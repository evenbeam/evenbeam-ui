import type { AssetKind } from '../api/types';

/** The addresses of the data pages. */
export class DataPath {
  static list(kind: AssetKind): string {
    return kind === 'dataset' ? '/datasets' : '/documents';
  }

  static asset(kind: AssetKind, id: number, version?: number | null): string {
    return `${DataPath.list(kind)}/${id}${version ? `?v=${version}` : ''}`;
  }

  /** ``agent`` is "project/slug": it gets the questions, and the page goes back to it. */
  static newDataset(agent?: string): string {
    return `/datasets/new${agent ? `?for=${agent}` : ''}`;
  }

  /** The new address of a link from before v1.1; null: the address is a good one. */
  static moved(pathname: string, params: URLSearchParams): string | null {
    const id = params.get('id');
    if (pathname === '/prompts') return id ? `/prompts/${id}` : null;
    if (pathname !== '/datasets') return null;
    const agent = params.get('for');
    if (agent) return DataPath.newDataset(agent);
    if (params.get('import')) return `/imports/${params.get('import')}`;
    const tab = params.get('tab');
    if (tab === 'imports') return '/imports';
    const kind = tab === 'corpus' ? 'corpus' : 'dataset';
    if (id) return DataPath.asset(kind, Number(id), Number(params.get('v')));
    return tab === 'corpus' ? '/documents' : null;
  }
}
