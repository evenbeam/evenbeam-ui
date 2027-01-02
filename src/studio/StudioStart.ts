/** The agent version that the test board of a project started from last. */
export class StudioStart {
  private static readonly VERSION = /^([^/]+)\/([^/@]+)@v(\d+)$/;
  private static readonly PREFIX = 'evenbeam.studio.start.';

  static took(agent: string, number: number): void {
    window.localStorage.setItem(StudioStart.PREFIX + agent.split('/')[0], `${agent}@v${number}`);
  }

  /** The version that the board of the project is about: "New" asks again what to build with it. */
  static last(project: string | null): { agent: string; v: string } | null {
    const [agent, v] = (window.localStorage.getItem(StudioStart.PREFIX + project) ?? '').split('@v');
    return v ? { agent, v } : null;
  }

  /** The flow page of "project/slug@v3". */
  static flow(version?: string | null): string {
    const parts = version?.match(StudioStart.VERSION);
    return parts ? `/studio/flow?agent=${parts[1]}/${parts[2]}&v=${parts[3]}` : '/studio/flow';
  }

  /** The test board for "project/slug@v3". A board that this version started already opens as it was. */
  static address(version?: string | null): string {
    const parts = version?.match(StudioStart.VERSION);
    if (!parts || window.localStorage.getItem(StudioStart.PREFIX + parts[1]) === version) return '/studio';
    return `/studio?agent=${parts[1]}/${parts[2]}&v=${parts[3]}`;
  }
}
