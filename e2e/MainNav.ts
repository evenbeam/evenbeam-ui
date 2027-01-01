import { expect, type Locator, type Page } from '@playwright/test';

/**
 * The top bar. A page link is either in the bar or in the menu of its
 * group (Data, Build, Operate); How to use is in the help of the account panel.
 */
export class MainNav {
  /** The labs open from the page Labs of the Build menu. */
  static readonly LABS = ['Documents lab', 'Prompts lab', 'Schema lab', 'Memory lab', 'Code review lab'];

  constructor(private readonly page: Page) {}

  get bar(): Locator {
    return this.page.getByRole('navigation', { name: 'Main' });
  }

  /** The link of a page, made visible: opens its group menu when necessary. */
  async link(name: string): Promise<Locator> {
    if (MainNav.LABS.includes(name)) {
      await this.labsPage();
      return this.page.getByRole('link', { name: `Open the ${name}` });
    }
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

  /** The state of the labs in Operate: each lab that answers has an "Open the <name> lab" link. */
  async labsPage(): Promise<Page> {
    await this.page.goto('/operate/labs');
    await expect(this.page.getByRole('heading', { level: 1, name: 'Labs' })).toBeVisible();
    return this.page;
  }
}
