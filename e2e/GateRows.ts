import { expect, request as playwright, type APIRequestContext } from '@playwright/test';

/**
 * The questions of the agents in the specs: a gate asks only the agent's
 * own dataset, so each spec uploads one before its gate. The rows come from
 * the dataset of the suite; E2E_GATE_ROWS makes the set smaller.
 *
 * The free Groq plan gives 100 requests a day for each model, and one
 * chat gate reads 75 items two times. With E2E_GATE_ROWS=10, a gate reads
 * 10 items of its suite's dataset, picked at equal steps so both labels
 * (and clean and unsafe code) are in it. The gate then sends 20 requests.
 *
 * A gate does not start with too few questions for its limits. So the
 * small mode publishes an own gate of the project (``e2e-chat``) with the
 * parts that 10 items can answer: no limit for the answer time, no
 * comparison with the live version and a low limit for the same answer. It
 * shows that the model path works end to end. The verdicts need the full
 * suites (a run with the local model).
 *
 * The set and the gate are normal ones of the project, and the agent's
 * gate settings select them: the product does not change.
 */
export class GateRows {
  static readonly ROWS = Number(process.env.E2E_GATE_ROWS ?? 0);
  static readonly BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
  static readonly SAMPLE_LIMIT = 100;

  private constructor(
    private readonly context: APIRequestContext,
    private readonly csrf: string,
  ) {}

  static get active(): boolean {
    return GateRows.ROWS > 0;
  }

  /** The gate that the agent uses: the suite, or its small copy. */
  static suite(name: string): string {
    return GateRows.active ? `e2e-${name}` : name;
  }

  /** Signs in as a user that may change the agent's gate settings. */
  static async open(username: string, password: string): Promise<GateRows> {
    const context = await playwright.newContext({ baseURL: GateRows.BASE_URL });
    const response = await context.post('/api/v1/auth/login', { data: { username, password } });
    expect(response.ok(), `${username} signs in: ${await response.text()}`).toBeTruthy();
    const cookies = (await context.storageState()).cookies;
    return new GateRows(context, cookies.find((cookie) => cookie.name === 'studio_csrf')?.value ?? '');
  }

  /**
   * The next gates of the agent ask the set of ``suite``. Returns its rows.
   */
  static async apply(user: [string, string], project: string, agent: string, suite: string): Promise<Record<string, unknown>[]> {
    const rows = await GateRows.open(...user);
    try {
      return await rows.useFor(project, agent, suite);
    } finally {
      await rows.close();
    }
  }

  /** The next gates of the agent ask the set of ``suite``. */
  async useFor(project: string, agent: string, suite: string): Promise<Record<string, unknown>[]> {
    const detail = await this.json('GET', `/api/v1/suites/${suite}`);
    // The suite names its file under the datasets directory (suites/chat.jsonl).
    const path = String(detail.suite.dataset.path);
    const sample = await this.json('GET', `/api/v1/datasets/sample?path=${encodeURIComponent(path)}&limit=${GateRows.SAMPLE_LIMIT}`);
    const rows = GateRows.spread(sample.rows as Record<string, unknown>[], GateRows.active ? GateRows.ROWS : GateRows.SAMPLE_LIMIT);
    const version = await this.dataset(project, `e2e-${suite}-${rows.length}`, rows);
    if (GateRows.active) await this.publishSmall(project, detail.suite);
    await this.json('PUT', `/api/v1/agents/${agent}/gate-settings?project=${project}`, { suite: GateRows.suite(suite), dataset_version_id: version });
    return rows;
  }

  async close(): Promise<void> {
    await this.context.dispose();
  }

  /** ``count`` rows at equal steps from the first to the last. */
  static spread<T>(rows: T[], count: number): T[] {
    if (rows.length <= count) return rows;
    return Array.from({ length: count }, (_, index) => rows[Math.round((index * (rows.length - 1)) / (count - 1))]);
  }

  private async publishSmall(project: string, suite: { name: string; version: string; checks: Record<string, unknown> }): Promise<void> {
    const name = GateRows.suite(suite.name);
    const checks: Record<string, unknown> = { ...suite.checks, latency: null, vs_baseline: null };
    if (suite.checks.determinism) checks.determinism = { min_ci_lower: 0.5 };
    const small = { ...suite, checks, min_n: { rate: GateRows.ROWS, latency: 1, paired: 1 } };
    const path = `/api/v1/projects/${project}/suites/${name}`;
    await this.json('PUT', path, { base: `${suite.name}@${suite.version}`, suite: small });
    await this.json('POST', `${path}/publish`);
  }

  /** The version id of the set: the same rows give the same version. */
  private async dataset(project: string, name: string, rows: Record<string, unknown>[]): Promise<number> {
    const file = { name: `${name}.jsonl`, mimeType: 'application/jsonl', buffer: Buffer.from(rows.map((row) => JSON.stringify(row)).join('\n') + '\n') };
    const assets: { id: number; name: string }[] = await this.json('GET', `/api/v1/assets?kind=dataset&project=${project}`);
    const found = assets.find((asset) => asset.name === name);
    const response = found
      ? await this.context.post(`/api/v1/assets/${found.id}/versions`, { headers: { 'X-CSRF-Token': this.csrf }, multipart: { file } })
      : await this.context.post(`/api/v1/assets?project=${project}`, { headers: { 'X-CSRF-Token': this.csrf }, multipart: { kind: 'dataset', name, file } });
    expect(response.ok(), `upload ${name}: ${await response.text()}`).toBeTruthy();
    // A new version answers with the version; a new dataset with the dataset.
    const body = await response.json();
    return found ? body.id : body.latest.id;
  }

  private async json(method: string, path: string, data?: unknown) {
    const response = await this.context.fetch(path, { method, data, headers: method === 'GET' ? {} : { 'X-CSRF-Token': this.csrf } });
    expect(response.ok(), `${method} ${path}: ${response.status()} ${await response.text()}`).toBeTruthy();
    return response.json();
  }
}
