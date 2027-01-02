/**
 * Pages that show one thing of one project, like `/agents/<project>/<agent>`.
 * After a project change the thing is not in the new project, so the list
 * of that kind opens.
 */
export class PageOfProject {
  private static readonly LISTS = ['agents', 'datasets', 'documents', 'prompts', 'suites', 'runs', 'gates', 'imports'];

  /** Pages that show nothing of the project. */
  private static readonly FREE = ['projects', 'profile', 'help', 'access', 'teams', 'audit', 'providers', 'settings'];

  static isFree(pathname: string): boolean {
    return this.FREE.includes(pathname.split('/').filter(Boolean)[0] ?? '');
  }

  /** The list to open instead of `pathname`; null: the page follows the project itself. */
  static listFor(pathname: string): string | null {
    const [section, ...rest] = pathname.split('/').filter(Boolean);
    if (section === undefined || rest.length === 0) return null;
    return this.LISTS.includes(section) ? `/${section}` : null;
  }
}
