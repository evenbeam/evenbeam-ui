import { metricLabel } from '../components/release/metrics';
import { t } from '../i18n';
import { formatPercent } from '../lib/format';

/** Why an old gate has another verdict with the draft. The server writes "match: 0.61 < 0.75". */
export class TrialReason {
  static say(why: string): string {
    const [, name, rest] = /^([\w:]+): (.+)$/.exec(why) ?? [];
    if (!name) return why;
    const label = name.startsWith('vs_baseline') ? t('Against live') : name === 'latency' ? t('Speed') : metricLabel(name);
    const rate = /^([\d.]+) < ([\d.]+)$/.exec(rest);
    if (rate) return t('{0}: sure of {1}, the limit is {2}', label, formatPercent(Number(rate[1]), 0), formatPercent(Number(rate[2]), 0));
    const time = /^([\d.]+) s > ([\d.]+) s$/.exec(rest);
    if (time) return t('{0}: {1} s, the limit is {2} s', label, time[1], time[2]);
    const rows = /^(\d+) rows, it needs (\d+)$/.exec(rest);
    if (rows) return t('{0}: {1} questions, it needs {2}', label, rows[1], rows[2]);
    if (rest === 'worse than production') return t('{0}: worse than the live version', label);
    return t('{0}: not measured in this gate', label);
  }
}
