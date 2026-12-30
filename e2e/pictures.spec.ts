import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';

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
  ['providers', '/providers'],
  ['labs', '/operate/labs'],
  ['settings', '/settings'],
];

test.skip(process.env.E2E_PICTURES !== '1', 'Set E2E_PICTURES=1 to take the pictures of a release.');
test.use({ colorScheme: 'dark', video: { mode: process.env.E2E_WALK === '1' ? 'on' : 'off', size: { width: 1440, height: 900 } } });

/** The demo needs no sign-in; an open dialog of the first visit closes. */
async function openDemo(page: Page): Promise<void> {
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

for (const [name, address] of PAGES) {
  test(`picture ${name}`, async ({ page }) => {
    await openDemo(page);
    await page.goto(address);
    await settle(page);
    test.skip(await page.getByText(/page not found|does not exist/i).first().isVisible(), `This version has no ${address}.`);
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
  const attempt = page.getByRole('button', { name: 'Try', exact: true });
  if (await attempt.isEnabled()) {
    await attempt.click();
    await look(4000);
  }
  await page.goto(`${AGENT}?v=2&tab=gates`);
  await settle(page);
  await look(1200);
  await page.locator('main').getByRole('button', { name: 'Run gate' }).first().click();
  await look(1500);
  const start = page.getByRole('dialog').getByRole('button', { name: 'Run gate' });
  if (await start.isVisible()) await start.click();
  await expect(page.locator('main').getByText('PASS', { exact: true }).first()).toBeVisible({ timeout: 90_000 });
  await look(3000);
  await page.mouse.wheel(0, 500);
  await look(2500);
});
