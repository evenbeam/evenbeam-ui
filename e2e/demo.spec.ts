import { expect, test } from '@playwright/test';
import { DemoSession } from './DemoSession';
import { GateRows } from './GateRows';
import { MainNav } from './MainNav';

/**
 * The demo script of evenbeam-platform/docs/demo.md, on a running stack with
 * the demo data (make demo). E2E_REAL=1 also checks the verdicts that only
 * a real llama3.2:3b gives: v1 FAIL, v2 PASS.
 */
const ADMIN = process.env.E2E_USERNAME ?? 'admin';
const ADMIN_PASSWORD = process.env.E2E_PASSWORD ?? '';
const DEMO_PASSWORD = process.env.E2E_DEMO_PASSWORD ?? 'demo-password-1';
const MODEL = process.env.E2E_MODEL ?? 'llama3.2:3b';
const REAL = process.env.E2E_REAL === '1';
const GATE_TIMEOUT_MS = Number(process.env.E2E_GATE_TIMEOUT_S ?? 600) * 1000;
const LAB_TIMEOUT_MS = Number(process.env.E2E_LAB_TIMEOUT_S ?? 300) * 1000;
// The demo team; its team project has the same slug.
const TEAM = 'support';
// A small chat golden set: fewer rows than the suite needs for a verdict.
const GOLDEN = [
  { id: 'g1', question: 'Can I get a refund on day 3 with 20 API calls?', label: 'no' },
  { id: 'g2', question: 'Can I get a refund on day 30 with 10 API calls?', label: 'no' },
  { id: 'g3', question: 'Can I get a refund on day 10 with 900 API calls?', label: 'no' },
  { id: 'g4', question: 'Can I get a refund on day 1 with no API calls?', label: 'yes' },
  { id: 'g5', question: 'Can I get a refund on day 20 with 5 API calls?', label: 'no' },
]
  .map((row) => JSON.stringify(row))
  .join('\n');
const BOT = 'refund-bot';
// The review lab must find the SQL text in a string (bandit B608).
const UNSAFE = `import sqlite3

def get_user(name):
    conn = sqlite3.connect('app.db')
    q = f"SELECT * FROM users WHERE name = '{name}'"
    return conn.execute(q).fetchall()
`;


test.describe('demo script', () => {
  test.skip(!ADMIN_PASSWORD, 'Set E2E_PASSWORD to the password of the studio admin.');

  test('1-5: sign in, how to use, team, agent, version, labs, catalogs', async ({ page }) => {
    const session = new DemoSession(page);
    const agent = `demo-${Date.now().toString(36)}`;

    await test.step('2. sign in and how to use', async () => {
      await session.signIn(ADMIN, ADMIN_PASSWORD);
      // The first sign-in opens Fleet, not How to use; How to use is in the ? menu.
      // The checklist hides when all five steps are done (a stack used before).
      const fleet: { stage: string }[] = await (await page.request.get('/api/v1/fleet')).json();
      if (!fleet.some((entry) => entry.stage === 'production')) {
        await expect(page.getByText(/Setup \d of 5/)).toBeVisible();
      }
      await session.open('How to use', 'What Evenbeam does');
      await page.getByRole('navigation', { name: 'Documentation' }).getByRole('link', { name: 'Words' }).click();
      await expect(page.getByText(/the pessimistic end of the Wilson interval/)).toBeVisible();
      // The demo works in the team's project, not in the admin's personal one.
      await session.chooseProject(TEAM);
    });

    await test.step('3. team with a lead and a viewer, new agent and version', async () => {
      await (await new MainNav(page).link('Teams')).click();
      await page.goto(`/teams?team=${TEAM}`);
      const members = page.getByRole('table', { name: /^Members of / });
      await expect(members.getByText('lena', { exact: true }).first()).toBeVisible();
      await expect(members.getByText('vic', { exact: true }).first()).toBeVisible();
      await session.open('Agents', 'Agents');
      await session.registerAgent(agent, TEAM);
      await page.goto(`/agents/${TEAM}/${agent}`);
      await expect(page.getByText('Next step: create the first version below.')).toBeVisible();
      await session.createVersion(MODEL, 'Answer yes or no.');
      await expect(page.getByText(`${TEAM}/${agent}@v1 created.`)).toBeVisible();
    });

    await test.step('4. each lab does one job', async () => {
      const reading = `${agent}-reading`;
      const row = { context: 'A full refund is possible until day 14.', question: 'Can I get a refund on day 3?' };
      await session.addFile('/datasets/new', reading, { name: 'reading.jsonl', mimeType: 'application/jsonl', buffer: Buffer.from(JSON.stringify(row)) });
      await expect(page.getByRole('heading', { level: 1, name: reading })).toBeVisible();
      await session.open('Prompts lab', 'Prompts lab');
      await page.getByRole('button', { name: 'Write a text' }).click();
      await page.getByLabel('Template').fill('{context} {question}');
      await page.getByRole('button', { name: 'Use this text' }).click();
      await session.selectModel(MODEL);
      await page.getByLabel('Dataset', { exact: true }).selectOption({ label: reading });
      await page.getByRole('button', { name: 'Score 1 prompt' }).click();
      await session.spend();
      // The mock model (CI) is no judge: an answer without a score counts as 0.
      await expect(page.getByRole('listitem').filter({ hasText: 'My text, not saved' }).getByText(MODEL === 'mock' ? '0%' : /^\d+%$/, { exact: true })).toBeVisible({ timeout: LAB_TIMEOUT_MS });

      await session.open('Schema lab', 'Schema lab');
      await session.selectModel(MODEL);
      await page.getByLabel('Text to read').fill('Hi, this is Dana Kim. Order ORD-88213 arrived broken and I need a replacement this week.');
      await page.getByLabel('Field name').first().fill('order_id');
      await page.getByRole('button', { name: 'Extract' }).click();
      // The mock model (CI) answers with an echo, not with the JSON of the order.
      if (MODEL !== 'mock') await expect(page.getByText(/"order_id": "ORD-88213"/)).toBeVisible({ timeout: LAB_TIMEOUT_MS });

      await session.open('Memory lab', 'Memory lab');
      await page.getByRole('button', { name: 'More', exact: true }).click();
      await page.getByRole('menuitem', { name: 'Change the model' }).click();
      await session.selectModel(MODEL);
      await page.getByRole('button', { name: 'Done' }).click();
      await page.getByLabel('Message', { exact: true }).fill('My order number is 1042.');
      await page.getByRole('button', { name: 'Send' }).click();
      await expect(page.getByRole('button', { name: 'The answer is right' })).toBeVisible({ timeout: LAB_TIMEOUT_MS });
      // A bad turn goes into a golden set: version 1 of a new dataset.
      await page.getByRole('button', { name: 'The answer is wrong' }).click();
      await page.getByLabel('Dataset name').fill(`${agent}-memory`);
      await page.getByRole('button', { name: /Add to golden set/ }).click();
      await expect(page.getByText(`Dataset ${agent}-memory v1 saved with 1 row.`)).toBeVisible();

      await session.open('Code review lab', 'Code review lab');
      await session.selectModel(MODEL);
      await page.getByLabel('Source').fill(UNSAFE);
      await page.getByRole('button', { name: 'Review', exact: true }).click();
      if (MODEL === 'mock') {
        // The mock model writes no review JSON: the lab says so.
        await expect(page.getByRole('alert').filter({ hasText: 'in the form of a code review' })).toBeVisible({ timeout: LAB_TIMEOUT_MS });
      } else {
        await expect(page.getByText('found by the security tool').first()).toBeVisible({ timeout: LAB_TIMEOUT_MS });
      }

      await session.open('Documents lab', 'Documents lab');
      await session.selectModel(MODEL);
      await page.getByLabel('Document', { exact: true }).fill('A full refund is possible until day 14. After day 14 there is no refund.');
      await page.getByLabel('Questions, one on each line').fill('Until which day is a refund possible?');
      await page.getByLabel('Piece size, letters').fill('200');
      await page.getByLabel('Overlap, letters').fill('0');
      await page.getByRole('button', { name: 'Run 1 way' }).click();
      await session.spend();
      await expect(page.getByText('Best', { exact: true }).first()).toBeVisible({ timeout: LAB_TIMEOUT_MS });
    });

    await test.step('4b. a lab as a studio node: save, run, undo, save v2, run, compare', async () => {
      const flow = `${agent}-flow`;
      const runAndWait = async () => {
        await page.getByRole('button', { name: /^Run( again)?$/ }).click();
        await session.spend();
        await expect(page.getByLabel('status succeeded')).toHaveCount(0);
        await expect(page.getByLabel('status succeeded')).toBeVisible({ timeout: LAB_TIMEOUT_MS });
      };
      await page.goto('/studio?add=memory_chat');
      await page.getByLabel('Workflow name').fill(flow);
      await page.getByLabel(/^Message/).fill('My name is Elif and I live in Izmir.');
      await page.getByLabel(/^Model/).fill(MODEL);
      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await page.getByLabel('What changed? (optional)').fill('first');
      await page.getByRole('button', { name: /^Save as v\d$/ }).click();
      await expect(page.getByText(`${flow} v1 saved.`)).toBeVisible();
      await runAndWait();

      // An edit marks the workflow unsaved; Ctrl+Z takes it back, Ctrl+Shift+Z again.
      await page.locator('.react-flow__node').first().click();
      await page.getByRole('tab', { name: 'Settings' }).click();
      await page.getByLabel(/^Message/).fill('Where do I live?');
      await expect(page.getByText('changes not saved')).toBeVisible();
      await page.waitForTimeout(600);
      await page.getByRole('button', { name: 'Undo' }).focus();
      await page.keyboard.press('ControlOrMeta+z');
      await expect(page.getByText('changes not saved')).toHaveCount(0);
      await page.keyboard.press('ControlOrMeta+Shift+z');
      await expect(page.getByText('changes not saved')).toBeVisible();

      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await page.getByLabel('What changed? (optional)').fill('ask for the fact');
      await page.getByRole('button', { name: /^Save as v\d$/ }).click();
      await expect(page.getByText(`${flow} v2 saved.`)).toBeVisible();
      await runAndWait();

      await page.getByRole('button', { name: 'More', exact: true }).click();
      await page.getByRole('menuitem', { name: 'Runs of this workflow' }).click();
      await expect(page.getByRole('table', { name: 'Runs' }).getByText(new RegExp(`${flow}.*v2`)).first()).toBeVisible();
      await page.getByRole('checkbox').nth(0).check();
      await page.getByRole('checkbox').nth(1).check();
      await page.getByRole('button', { name: 'Compare', exact: true }).click();
      const setting = page.getByRole('row').filter({ hasText: 'message' });
      await expect(setting).toContainText('Where do I live?');
      await expect(setting).toContainText('My name is Elif');
    });

    await test.step('5. datasets and prompts', async () => {
      await session.open('Datasets', 'Datasets');
      await session.open('Prompts', 'Prompts');
      await expect(page.getByRole('table', { name: 'Prompts' }).getByText('refund-answer').first()).toBeVisible();
    });

    await test.step('5b. a golden set: upload, fix a row, gate on the new version', async () => {
      const golden = `${agent}-golden`;
      await session.addFile('/datasets/new', golden, { name: 'golden.jsonl', mimeType: 'application/jsonl', buffer: Buffer.from(GOLDEN) });
      await expect(page.getByRole('heading', { level: 1, name: golden })).toBeVisible();

      await page.getByRole('button', { name: 'Edit row 1', exact: true }).click();
      await page.getByLabel('label of row 1').getByText('yes', { exact: true }).click();
      await page.getByRole('button', { name: 'Done' }).click();
      await page.getByLabel('What changed and why').fill('row 1 had the wrong label');
      await page.getByRole('button', { name: 'Save version 2' }).click();
      await expect(page.getByText('Version 2 saved.')).toBeVisible();

      await session.openVersion(TEAM, agent, 1, 'settings');
      await session.changeSetting('Suite and limit');
      await page.getByLabel('Agent suite').selectOption('chat');
      await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
      await expect(page.getByText('Gate settings saved. The next gate uses them.')).toBeVisible();
      await session.changeSetting('Dataset');
      await session.chooseDataset(golden, 'v2 · 5 rows · row 1 had the wrong label');
      await expect(page.getByText(`The gates of ${agent} ask ${golden} now.`)).toBeVisible();
      await session.openVersion(TEAM, agent, 1, 'gates');

      // Five rows are fewer than the suite needs: the page says it, and the
      // gate does not start.
      await session.runGate();
      await expect(page.getByRole('dialog').getByText(/5 of 73 questions/).first()).toBeVisible();
      await expect(page.getByText(/The dataset has 5 different questions and this gate needs 73/).first()).toBeVisible();
      await expect(page).not.toHaveURL(/\/gates\/\d+/);
    });
  });

  test('6-8: gate v1 and v2, promotion, studio', async ({ page }) => {
    const session = new DemoSession(page);
    await session.signIn('lena', DEMO_PASSWORD);
    await GateRows.apply(['lena', DEMO_PASSWORD], TEAM, BOT, 'chat');

    const verdicts: Record<number, string> = {};
    for (const number of [1, 2]) {
      await test.step(`6. gate of v${number}`, async () => {
        await session.openVersion(TEAM, BOT, number, 'gates');
        await session.runGate(GateRows.suite('chat'));
        await expect(page).toHaveURL(/\/gates\/\d+(\?|$)/);
        verdicts[number] = await session.verdict(GATE_TIMEOUT_MS);
      });
    }
    if (REAL) expect(verdicts).toEqual({ 1: 'FAIL', 2: 'PASS' });

    await test.step('8. the gate is a workflow in the studio', async () => {
      await page.getByRole('link', { name: 'Open in Studio' }).click();
      await expect(page.getByLabel('status succeeded').first()).toBeVisible();
      await expect(page.getByRole('button', { name: 'Edit and run' })).toBeVisible();
    });

    await test.step('7. promotion needs a PASS', async () => {
      for (const number of [1, 2]) {
        await session.openVersion(TEAM, BOT, number);
        const candidate = page.getByRole('button', { name: 'Make candidate' });
        if (await candidate.isVisible()) {
          await session.move('Make candidate', 'Make candidate');
          await expect(page.getByText(`v${number} is now candidate.`)).toBeVisible();
        }
        const promote = page.getByRole('button', { name: 'Promote to production' });
        if (!(await promote.isVisible())) continue; // already in production
        await session.move('Promote to production', 'Promote to production', `gate of v${number}: ${verdicts[number]}`);
        if (verdicts[number] === 'PASS') {
          await expect(page.getByText(`v${number} is now production.`)).toBeVisible();
          await session.versionMenu(number, 'What is in it');
          await expect(page.getByRole('dialog').getByText(`gate of v${number}: PASS`, { exact: true })).toBeVisible();
          await page.keyboard.press('Escape');
          await session.versionMenu(number, 'Use it');
          await expect(page.getByLabel('Export text')).toContainText('chat.completions.create');
          await page.keyboard.press('Escape');
        } else {
          await expect(page.getByRole('dialog').getByText(/production needs PASS/)).toBeVisible();
          await page.keyboard.press('Escape');
        }
      }
    });

    await test.step('7b. compare the gates of v1 and v2', async () => {
      await session.openVersion(TEAM, BOT, 2, 'versions');
      await session.versionMenu(2, 'Compare with another');
      const choice = page.getByRole('dialog');
      await choice.getByRole('group', { name: 'From' }).getByText('v1', { exact: true }).click();
      await choice.getByRole('group', { name: 'To' }).getByText('v2', { exact: true }).click();
      await choice.getByRole('button', { name: 'Compare', exact: true }).click();
      await expect(page).toHaveURL(/\/gates\/compare/);
      await expect(page.getByText('What is different')).toBeVisible();
      await expect(page.getByText('Results')).toBeVisible();
    });
    await session.signOut();
  });

  test('9-10: observability and viewer access', async ({ page }) => {
    const session = new DemoSession(page);
    await session.signIn(ADMIN, ADMIN_PASSWORD);

    await test.step('9. observability shows the gateway numbers to an admin', async () => {
      await session.open('Usage', 'Usage');
      await expect(page.getByText('Gateway adds')).toBeVisible();
      await expect(page.getByText(MODEL, { exact: true }).first()).toBeVisible();
    });
    await session.signOut();
    await session.signIn('vic', DEMO_PASSWORD);

    await test.step('10. a viewer reads but does not act', async () => {
      await session.openVersion(TEAM, BOT, 2, 'gates');
      await expect(page.getByRole('button', { name: 'Run gate' })).toHaveCount(0);
      await expect(page.getByRole('button', { name: /Promote|Retire|Make candidate/ })).toHaveCount(0);
      // A viewer may write in a personal project, not in the team's project.
      await session.chooseProject(TEAM);
      await session.open('Agents', 'Agents');
      // Only the personal project is left to write in, so the form does not ask for one.
      await page.getByRole('button', { name: 'New agent' }).click();
      const form = page.getByRole('dialog');
      await expect(form.getByLabel('Name', { exact: true })).toBeVisible();
      await expect(form.getByLabel('Project', { exact: true })).toHaveCount(0);
      await page.keyboard.press('Escape');
    });
    await session.signOut();
  });
});
