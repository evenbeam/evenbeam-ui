import { expect, type Page } from '@playwright/test';
import { MainNav } from './MainNav';

/** Sign-in, sign-out and navigation steps of the demo, in the UI. */
export class DemoSession {
  constructor(private readonly page: Page) {}

  /** A new user gets the tour of the menus at the first sign-in: skip it. */
  static async skipTour(page: Page): Promise<void> {
    await page.addLocatorHandler(page.getByRole('dialog').getByRole('button', { name: 'Skip', exact: true }), (skip) => skip.click({ timeout: 2000 }).catch(() => undefined));
  }

  async signIn(username: string, password: string): Promise<void> {
    await DemoSession.skipTour(this.page);
    await this.page.goto('/fleet');
    await expect(this.page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await this.page.getByLabel('Username').fill(username);
    await this.page.getByLabel('Password').fill(password);
    await this.page.getByRole('button', { name: 'Sign in' }).click();
    // The sign-in opens the page the user asked for; How to use is in the ? menu.
    await expect(this.page.getByRole('heading', { level: 1, name: 'Fleet', exact: true })).toBeVisible();
  }

  /**
   * Selects a project in the header picker. The pages then show only its
   * records, and the URL carries it (`?project=`).
   */
  async chooseProject(slug: string): Promise<void> {
    await this.page.getByRole('button', { name: /^Project: / }).click();
    // The search also matches the slug; the URL check below catches a wrong pick.
    await this.page.getByLabel('Search projects').fill(slug);
    await this.page.getByRole('listbox', { name: 'Projects' }).getByRole('option').first().click();
    await expect(this.page).toHaveURL(new RegExp(`[?&]project=${slug}(&|$)`));
  }

  async signOut(): Promise<void> {
    await this.page.getByRole('button', { name: /^Account/ }).click();
    await this.page.getByRole('button', { name: 'Sign out' }).click();
    await expect(this.page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  }

  async open(link: string, heading: string): Promise<void> {
    await (await new MainNav(this.page).link(link)).click();
    // A real model on the same machine slows every request; give a page a minute.
    await expect(this.page.getByRole('heading', { level: 1, name: heading, exact: true })).toBeVisible({ timeout: 60_000 });
  }

  /** Opens a version of an agent, on one tab of its page; returns when its state line shows. */
  async openVersion(project: string, agent: string, number: number, tab = 'versions'): Promise<void> {
    await this.page.goto(`/agents/${project}/${agent}?v=${number}&tab=${tab}`);
    await expect(this.page.getByText(`${project}/${agent}@v${number}`).first()).toBeVisible();
  }

  /**
   * Picks a model in the Model field. The field is a text box until the
   * gateway's model list loads, so the step waits for the select.
   */
  async selectModel(model: string): Promise<void> {
    const field = this.page.getByRole('combobox', { name: 'Model', exact: true });
    await expect(field).toBeVisible();
    await field.selectOption(model);
  }

  /** The window New agent: the Studio opens with the empty flow of the agent. */
  async registerAgent(slug: string, project: string): Promise<void> {
    await this.page.getByRole('button', { name: 'New agent' }).click();
    const form = this.page.getByRole('dialog');
    await form.getByLabel('Name', { exact: true }).fill(slug);
    const choice = form.getByLabel('Project', { exact: true });
    if (await choice.isVisible()) await choice.selectOption(project);
    await form.getByRole('button', { name: 'Create and open Studio' }).click();
    await expect(this.page).toHaveURL(/\/studio\/flow/);
    await expect(this.page.getByLabel('Name of the flow')).toHaveValue(slug);
  }

  /** The window Run a gate on the tab Gates of an agent. */
  async runGate(suite?: string): Promise<void> {
    await this.page.locator('main').getByRole('button', { name: 'Run gate' }).first().click();
    const form = this.page.getByRole('dialog', { name: 'Run a gate' });
    if (suite) await form.getByLabel('Suite', { exact: true }).selectOption(suite);
    await form.getByRole('button', { name: 'Run gate' }).click();
  }

  /** Waits for the verdict of the open gate page and gives it. */
  async verdict(timeout: number): Promise<string> {
    const badge = this.page.getByRole('region', { name: 'State' }).getByText(/^(PASS|FAIL|ERROR|STOPPED|NOT ENOUGH DATA)$/);
    await expect(badge.first()).toBeVisible({ timeout });
    return (await badge.first().textContent())!.trim();
  }

  /** Moves the open version to another stage, with a note for the audit log. */
  async move(button: string, confirm: string, note = ''): Promise<void> {
    await this.page.getByRole('button', { name: button }).click();
    const form = this.page.getByRole('dialog');
    if (note) await form.getByLabel(/^Why now\?/).fill(note);
    await form.getByRole('button', { name: confirm }).click();
  }

  /** The button Change of one line on the tab Settings of an agent. */
  async changeSetting(name: string): Promise<void> {
    await this.page.getByRole('listitem').filter({ hasText: name }).getByRole('button', { name: 'Change' }).first().click();
  }

  /** The window with the questions of an agent: a dataset and, when wanted, one of its versions. */
  async chooseDataset(name: string, version?: string): Promise<void> {
    const form = this.page.getByRole('dialog', { name: /^Questions of / });
    await form.getByRole('radio', { name: new RegExp(`^${name}`) }).check();
    if (version) await form.getByLabel('Dataset version').selectOption({ label: version });
    await form.getByRole('button', { name: 'Use these questions' }).click();
  }

  /** One entry of the menu of a version on the tab Versions. */
  async versionMenu(number: number, entry: string): Promise<void> {
    const tab = this.page.getByRole('tab', { name: /^Versions/ });
    if ((await tab.getAttribute('aria-selected')) !== 'true') await tab.click();
    await this.page.getByRole('button', { name: `More for v${number}`, exact: true }).click();
    await this.page.getByRole('menuitem', { name: entry }).click();
  }

  /** Model, prompt and save, for the first version of an agent. */
  async createVersion(model: string, system: string): Promise<void> {
    await this.selectModel(model);
    await this.page.getByRole('button', { name: /^Next/ }).click();
    await this.page.getByLabel('System prompt').fill(system);
    await this.page.getByRole('button', { name: /^Next/ }).click();
    await this.page.getByRole('button', { name: 'Create version' }).click();
  }

  /** Yes to the tokens that a button is about to use. */
  async spend(): Promise<void> {
    await this.page.getByRole('dialog').getByRole('button', { name: 'Start it', exact: true }).click();
  }

  /** A new dataset or document: the file, what we read, the name. */
  async addFile(address: string, name: string, file: { name: string; mimeType: string; buffer: Buffer }): Promise<void> {
    await this.page.goto(address);
    await this.page.getByLabel('File', { exact: true }).setInputFiles(file);
    await this.page.getByRole('button', { name: /^Next/ }).click();
    await this.page.getByRole('button', { name: 'Next: Name it' }).click({ timeout: 60_000 });
    await this.page.getByLabel('Name', { exact: true }).fill(name);
    await this.page.getByRole('button', { name: /^Create (dataset|document)$/ }).click();
  }
}
