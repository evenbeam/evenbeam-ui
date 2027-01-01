import type { RunSummary } from '../api/types';
import { metricLabel } from '../components/release';
import { t } from '../i18n';

/** Names of runs for a reader: the workflow and its version. */
export class RunWords {
  /** "v2", or a part of the id when the workflow was not saved. */
  static version(run: RunSummary): string {
    const number = run.workflow_version?.split('@')[1];
    return number ? (number.startsWith('v') ? number : `v${number}`) : run.id.slice(0, 8);
  }

  /** The plain name of a result: "latency p95 s" is "p95". */
  static result(metric: string): string {
    if (metric === 'run_time_s') return t('Time of the run');
    const part = /p(50|95)/.exec(metric)?.[0];
    if (part && metric.includes('TTFT')) return t('First token {0}', part);
    // The server writes the port first: "rate · match" is the rate "match".
    return part ?? metricLabel(metric.split(' · ').pop()!);
  }

  static pair(a: RunSummary, b: RunSummary): string {
    if (a.workflow_version && a.workflow_version === b.workflow_version) return t('{0} {1}, two runs', a.workflow_name, RunWords.version(a));
    const same = a.workflow_name === b.workflow_name;
    return same ? t('{0} {1} against {2}', a.workflow_name, RunWords.version(a), RunWords.version(b)) : t('{0} against {1}', `${a.workflow_name} ${RunWords.version(a)}`, `${b.workflow_name} ${RunWords.version(b)}`);
  }
}
