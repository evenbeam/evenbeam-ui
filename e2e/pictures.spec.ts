import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { DemoSession } from './DemoSession';

/**
 * Pictures and a video of the UI for a release: the pages of the demo build
 * with its sample data, so no server and no model runs. It runs only with
 * E2E_PICTURES=1, on a demo that E2E_BASE_URL gives. E2E_WALK=1 records the
 * video too.
 */
const OUT = process.env.E2E_PICTURE_DIR ?? 'test-results/pictures';
const AGENT = '/agents/support/refund-bot';

/** The pages, as file name and address. A page that an old version lacks is left out. */
const PAGES: [string, string][] = [
  ['fleet', '/fleet'],
  ['agent', `${AGENT}?v=2`],
  ['gate-run', '/gates/3'],
  ['flow', '/studio/flow'],
  ['studio', '/studio'],
  ['datasets', '/datasets'],
  ['documents', '/documents'],
  ['prompts', '/prompts'],
  ['archive', '/archive'],
  ['providers', '/providers'],
  ['labs', '/operate/labs'],
  ['settings', '/settings'],
  ['help', '/help/ex-search'],
];

test.skip(process.env.E2E_PICTURES !== '1', 'Set E2E_PICTURES=1 to take the pictures of a release.');
test.use({ colorScheme: 'dark', video: { mode: process.env.E2E_WALK === '1' ? 'on' : 'off', size: { width: 1440, height: 900 } } });

/** The demo needs no sign-in; an open dialog of the first visit closes. */
async function openDemo(page: Page): Promise<void> {
  // The strip of the demo is not a part of the app.
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => document.head.append(Object.assign(document.createElement('style'), { textContent: '[role=note]:has(button){display:none!important}' }))));
  await page.goto('/fleet');
  await expect(page.getByRole('heading', { level: 1, name: 'Fleet' })).toBeVisible();
  const close = page.getByRole('dialog').getByRole('button', { name: /^(Skip|Close)$/ }).first();
  if (await close.isVisible()) await close.click();
}

/** Waits until the page has its data: no "Loading" and no new request. */
async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  await expect(page.getByLabel('Loading')).toHaveCount(0);
  await page.waitForTimeout(600);
}

/** An agent that searches its documents and answers one question. */
async function fillFlow(page: Page): Promise<void> {
  await new DemoSession(page).selectModel('llama3.2:3b');
  await page.getByRole('button', { name: 'Add a step here' }).first().click();
  await page.getByRole('dialog').getByRole('radio', { name: /^Search/ }).click();
  await page.getByRole('button', { name: 'Add the step' }).click();
  await page.getByLabel('Documents').selectOption({ index: 1 });
  await page.waitForTimeout(800);
  await page.getByRole('list', { name: 'Steps' }).getByRole('button', { name: /^Model/ }).click();
  await page.getByLabel('Prompt', { exact: true }).fill('Policy:\n{search}\n\nQuestion: {question}\nAnswer with yes or no only.');
  await page.getByLabel('question', { exact: true }).fill('I cancel on day 3 after 20 API calls. Do I get a full refund?');
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'Try', exact: true }).click();
  await expect(page.getByText(/^\d+ pieces?:/).first()).toBeVisible();
  // The steps light up one after another: the picture shows the end.
  await page.waitForTimeout(2500);
}

for (const [name, address] of PAGES) {
  test(`picture ${name}`, async ({ page }) => {
    await openDemo(page);
    await page.goto(address);
    await settle(page);
    test.skip(await page.getByText(/page not found|does not exist/i).first().isVisible(), `This version has no ${address}.`);
    if (name === 'flow') await fillFlow(page);
    await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  });
}

test('walk from the agent to its gate', async ({ page }) => {
  test.skip(process.env.E2E_WALK !== '1', 'Set E2E_WALK=1 to record the video.');
  await openDemo(page);
  const look = (ms: number) => page.waitForTimeout(ms);
  await page.goto('/fleet');
  await settle(page);
  await look(1500);
  await page.goto('/studio/flow');
  await settle(page);
  await look(1500);
  await fillFlow(page);
  await look(3000);
  await page.goto(`${AGENT}?v=2&tab=gates`);
  await settle(page);
  await look(1200);
  await page.locator('main').getByRole('button', { name: 'Run gate' }).first().click();
  await look(1500);
  await page.getByRole('dialog', { name: 'Run a gate' }).getByRole('button', { name: 'Run gate' }).click();
  await expect(page.locator('main').getByText('PASS', { exact: true }).first()).toBeVisible({ timeout: 90_000 });
  await look(3000);
  await page.mouse.wheel(0, 500);
  await look(2500);
});
