import { expect, type Locator, type Page } from '@playwright/test';

/**
 * The top bar. A page link is either in the bar or in the menu of its
 * group (Data, Build, Operate); How to use is in the help of the account panel.
 */
export class MainNav {
  /** The labs open from the Labs tab of the Operate pages. */
  static readonly LABS = ['RAG', 'Prompt', 'Schema', 'Memory', 'Review'];
  /** The short names of the tests, and the tabs of the Operate pages. */
  static readonly SYSTEM: Record<string, string> = { Checks: 'Nightly checks', Providers: 'Providers', People: 'People', Settings: 'Settings', Audit: 'Audit log' };

  constructor(private readonly page: Page) {}

  get bar(): Locator {
    return this.page.getByRole('navigation', { name: 'Main' });
  }

  /** The link of a page, made visible: opens its group menu when necessary. */
  async link(name: string): Promise<Locator> {
    if (MainNav.LABS.includes(name)) {
      await this.labsPage();
      return this.page.getByRole('link', { name: `Open the ${name} lab` });
    }
    if (name in MainNav.SYSTEM) return this.systemTab(MainNav.SYSTEM[name]);
    if (name === 'Suites') {
      await (await this.link('Gates')).click();
      return this.page.getByRole('link', { name: 'Gate catalog' });
    }
    if (name === 'How to use') {
      await this.page.getByRole('button', { name: /^Account/ }).click();
      await this.page.getByRole('button', { name: 'Help', exact: true }).click();
      return this.page.getByRole('dialog', { name: 'Help' }).getByRole('link', { name: 'Documentation' });
    }
    const direct = this.bar.getByRole('link', { name, exact: true });
    if (await direct.isVisible()) return direct;
    const menus = this.bar.getByRole('button');
    for (let index = 0; index < (await menus.count()); index += 1) {
      const menu = menus.nth(index);
      if ((await menu.getAttribute('aria-expanded')) !== 'true') await menu.click();
      // The menu opens with a short animation.
      if (await direct.waitFor({ state: 'visible', timeout: 1000 }).then(() => true, () => false)) return direct;
      await menu.click();
    }
    await expect(direct, `no link "${name}" in the top bar`).toBeVisible();
    return direct;
  }

  /** A tab of the Operate pages, made visible. */
  private async systemTab(name: string): Promise<Locator> {
    await (await this.link('Nightly checks')).click();
    return this.page.getByRole('navigation', { name: 'Operate pages' }).getByRole('link', { name, exact: true });
  }

  /** The Labs tab: each lab that answers has an "Open the <name> lab" link. */
  async labsPage(): Promise<Page> {
    await (await this.systemTab('Labs')).click();
    await expect(this.page.getByRole('heading', { level: 1, name: 'Labs' })).toBeVisible();
    return this.page;
  }
}
