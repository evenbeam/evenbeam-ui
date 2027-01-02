import { expect, test, type Page } from '@playwright/test';
import { ApiUser } from './ApiUser';
import { DemoSession } from './DemoSession';

/**
 * A new user makes an agent with steps and nothing else than the pages: own
 * project, document, questions, flow, version, gate, live address. It needs
 * no demo data. The verdict needs a real model, so with ``mock`` the test
 * ends when the gate has one.
 */
const ADMIN = process.env.E2E_USERNAME ?? 'admin';
const ADMIN_PASSWORD = process.env.E2E_PASSWORD ?? '';
const MODEL = process.env.E2E_MODEL ?? 'llama3.2:3b';
const REAL = process.env.E2E_REAL === '1';
const GATE_TIMEOUT_MS = Number(process.env.E2E_GATE_TIMEOUT_S ?? 600) * 1000;

const STAMP = Date.now().toString(36);
const PERSON = `flow-${STAMP}`;
const PASSWORD = 'flow-password-1';
const PROJECT = `refunds-${STAMP}`;
const AGENT = 'refund-flow';
const POLICY = [
  'Refund policy.',
  'A customer gets a full refund when the cancellation is in the first 14 days and the account made fewer than 500 API calls.',
  'After day 14 there is no full refund.',
  'With 500 or more API calls there is no full refund.',
].join('\n\n');

/** ``count`` different questions whose answer the policy gives without doubt. */
function questions(count: number): string {
  return Array.from({ length: count }, (_, index) => {
    const yes = index % 2 === 0;
    const day = yes ? 1 + (index % 10) : 20 + index;
    return `${JSON.stringify({ question: `I cancel on day ${day} after ${10 + index} API calls. Do I get a full refund?`, answer: yes ? 'yes' : 'no' })}\n`;
  }).join('');
}

test.describe.configure({ mode: 'serial' });
test.skip(!ADMIN_PASSWORD, 'Set E2E_PASSWORD to the password of the studio admin.');

test.beforeAll(async () => {
  const admin = await ApiUser.signIn(ADMIN, ADMIN_PASSWORD);
  await admin.ok('POST', '/api/v1/users', { username: PERSON, display_name: 'Flow', password: PASSWORD });
  await admin.close();
});

async function giveQuestions(page: Page, name: string, content: string): Promise<void> {
  await new DemoSession(page).addFile(`/datasets/new?for=${PROJECT}/${AGENT}&project=${PROJECT}`, name, { name: `${name}.jsonl`, mimeType: 'application/jsonl', buffer: Buffer.from(content) });
  // The page of the agent opens when its gates ask the new questions.
  await expect(page).toHaveURL(new RegExp(`/agents/${PROJECT}/${AGENT}`));
}

test('from a new project to an answer of the live address', async ({ page, request }) => {
  const session = new DemoSession(page);
  await session.signIn(PERSON, PASSWORD);

  await test.step('the owner of a new project can work in it', async () => {
    await page.goto('/projects');
    await page.getByRole('button', { name: 'New project' }).click();
    await page.getByLabel('Name', { exact: true }).fill('Refunds');
    await page.getByLabel('Address').fill(PROJECT);
    await page.getByRole('button', { name: 'Create the project' }).click();
    await expect(page.locator('main').getByText('Refunds').first()).toBeVisible();
    await session.addFile(`/documents/new?project=${PROJECT}`, 'refund-policy', { name: 'policy.txt', mimeType: 'text/plain', buffer: Buffer.from(POLICY) });
    await expect(page.getByRole('heading', { level: 1, name: 'refund-policy' })).toBeVisible();
  });

  await test.step('the flow searches the document, then answers', async () => {
    await page.goto(`/studio/flow?project=${PROJECT}`);
    const save = page.getByRole('button', { name: 'Save as a version' });
    await expect(page.getByText('NOT READY')).toBeVisible();
    await expect(save).toBeDisabled();
    await expect(page.locator('main').getByText(/Request failed/)).toHaveCount(0);
    await session.selectModel(MODEL);
    await page.getByRole('button', { name: 'Add a step here' }).first().click();
    await page.getByRole('dialog').getByRole('radio', { name: /^Search/ }).click();
    await page.getByRole('button', { name: 'Add the step' }).click();
    await page.getByRole('combobox', { name: 'Documents' }).selectOption({ label: 'refund-policy v1' });
    await page.getByRole('list', { name: 'Steps' }).getByRole('button', { name: /^Model/ }).click();
    await page.getByLabel('Prompt', { exact: true }).fill('Policy:\n{search}\n\nQuestion: {question}\nAnswer with yes or no only.');
    await expect(save).toBeEnabled();
    await page.getByLabel('question', { exact: true }).fill('I cancel on day 3 after 20 API calls. Do I get a full refund?');
    await page.getByRole('button', { name: 'Try', exact: true }).click();
    await expect(page.getByText(/1 piece: “Refund policy/)).toBeVisible();
    await save.click();
    await page.getByLabel('Agent slug').fill(AGENT);
    await page.getByRole('button', { name: 'Save as v1' }).click();
    await expect(page).toHaveURL(new RegExp(`/agents/${PROJECT}/${AGENT}`));
  });

  await test.step('too few questions stop the gate before it starts', async () => {
    await giveQuestions(page, 'few', questions(20));
    await page.goto(`/agents/${PROJECT}/${AGENT}?tab=datasets`);
    await expect(page.getByText('20 ROWS')).toBeVisible();
    await expect(page.getByText(/20 of 73 questions/).first()).toBeVisible();
  });

  await test.step('the gate asks every question to the whole flow', async () => {
    // The rows have no column "context": the agent searches it itself.
    await giveQuestions(page, 'enough', questions(75));
    await page.goto(`/agents/${PROJECT}/${AGENT}?tab=gates`);
    await session.runGate();
    await expect(page).toHaveURL(/\/gates\/\d+/);
    expect(await session.verdict(GATE_TIMEOUT_MS)).toMatch(REAL ? /^PASS$/ : /^(PASS|FAIL)$/);
    await expect(page.getByRole('region', { name: 'State' }).getByText(/of 75 right/)).toBeVisible();
  });
  if (!REAL) return;

  await test.step('the live address answers with the version', async () => {
    await page.goto(`/agents/${PROJECT}/${AGENT}?v=1`);
    for (const action of ['Make candidate', 'Promote to production']) {
      await session.move(action, action, 'e2e');
      await expect(page.getByRole('dialog')).toBeHidden();
    }
    await page.getByRole('button', { name: 'Use it' }).click();
    await page.getByRole('button', { name: 'Create an API key' }).click();
    const key = (await page.getByText(/^lst_/).textContent())!.trim();
    const url = `/api/v1/live/${PROJECT}/${AGENT}`;
    const data = { question: 'I cancel on day 3 after 20 API calls. Do I get a full refund?' };
    const answer = await request.post(url, { headers: { Authorization: `Bearer ${key}` }, data });
    expect(answer.status(), await answer.text()).toBe(200);
    expect(await answer.json()).toMatchObject({ answer: expect.stringMatching(/yes/i), version: `${PROJECT}/${AGENT}@v1` });
    expect((await request.post(url, { data, headers: { Authorization: 'Bearer lst_wrong' } })).status()).toBe(401);
  });
});
