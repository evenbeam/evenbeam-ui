import { expect, test } from '@playwright/test';
import { ApiUser } from './ApiUser';

/**
 * The first hour of a new user, over the borders of the pages: the tour, the
 * explanation of the gate, a new prompt and the two boards of the Studio.
 * It asks no model.
 */
const ADMIN = process.env.E2E_USERNAME ?? 'admin';
const ADMIN_PASSWORD = process.env.E2E_PASSWORD ?? '';
const MODEL = process.env.E2E_MODEL ?? 'llama3.2:3b';

const STAMP = Date.now().toString(36);
const PERSON = `first-${STAMP}`;
const PASSWORD = 'first-password-1';
const PROJECT = `first-hour-${STAMP}`;
const AGENT = 'bot';

test.skip(!ADMIN_PASSWORD, 'Set E2E_PASSWORD to the password of the studio admin.');

test('the first hour of a new user', async ({ page }) => {
  const admin = await ApiUser.signIn(ADMIN, ADMIN_PASSWORD);
  await admin.ok('POST', '/api/v1/users', { username: PERSON, display_name: 'A person with a long name', password: PASSWORD });
  await admin.close();

  await test.step('the tour opens, stays open, and does not come again', async () => {
    await page.goto('/login');
    await page.getByLabel('Username').fill(PERSON);
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/project=/);
    await page.waitForLoadState('networkidle');
    await expect(page.locator('#tour-title')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Fleet' })).toBeVisible();
    await expect(page.locator('#tour-title')).toHaveCount(0);
  });

  await test.step('nothing in the top bar covers another thing', async () => {
    for (const width of [1024, 1280, 1366, 1440, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      const parts = await Promise.all([/^Project/, 'Search', /^Inbox/, /^Account/].map((name) => page.getByRole('banner').getByRole('button', { name }).boundingBox()));
      parts.slice(1).forEach((part, index) => expect(parts[index]!.x + parts[index]!.width, `at ${width} px`).toBeLessThanOrEqual(part!.x));
      expect(parts.at(-1)!.x + parts.at(-1)!.width, `at ${width} px`).toBeLessThanOrEqual(width);
    }
  });

  const user = await ApiUser.signIn(PERSON, PASSWORD);
  await user.ok('POST', '/api/v1/projects', { slug: PROJECT, name: 'First hour', description: '' });
  await user.ok('POST', `/api/v1/agents?project=${PROJECT}`, { slug: AGENT, type: 'chat', description: '', on_call: '' });
  const version = (template: string) => user.ok('POST', `/api/v1/agents/${AGENT}/versions?project=${PROJECT}`, { model: MODEL, prompt: { name: 'reply', template }, params: { temperature: 0 } });
  const agentPage = (number: number) => `/agents/${PROJECT}/${AGENT}?v=${number}&project=${PROJECT}`;

  await test.step('the user closes the explanation of the gate one time', async () => {
    await version('Old prompt: {question}');
    await page.goto(agentPage(1));
    const intro = page.getByRole('region', { name: 'What is a gate?' });
    await intro.getByRole('button', { name: 'Close' }).click();
    await page.reload();
    await expect(page.getByRole('link', { name: 'Open in Studio' })).toBeVisible();
    await expect(intro).toHaveCount(0);
  });

  await test.step('both boards of the Studio show the version that was opened', async () => {
    const start = page.getByText(/^What do you want to build with/);
    for (const [number, prompt] of [[1, 'Old prompt: {question}'], [2, 'New prompt: {question}']] as const) {
      if (number === 2) await version(prompt);
      await page.goto(agentPage(number));
      await page.getByRole('link', { name: 'Open in Studio' }).click();
      await expect(page.getByLabel('Prompt', { exact: true })).toHaveValue(prompt);
      await page.getByRole('link', { name: 'Test workflow' }).click();
      await expect(start).toHaveText(`What do you want to build with ${AGENT} v${number}?`);
      await page.getByRole('button', { name: /Its questions and steps/ }).click();
      await expect(page.locator('.react-flow__node').filter({ hasText: `reply@${number}` })).toBeVisible();
    }
    // The board stays when the user looks at the flow; "New" asks again.
    await page.getByRole('link', { name: 'Agent flow' }).click();
    await page.getByRole('link', { name: 'Test workflow' }).click();
    await expect(page.locator('.react-flow__node')).toHaveCount(3);
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('menuitem', { name: 'New workflow' }).click();
    await expect(start).toBeVisible();
  });
  await user.close();
});
