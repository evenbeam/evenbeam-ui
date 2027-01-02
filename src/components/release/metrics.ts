import type { CheckSummary, GateSummary, RateSummary } from '../../api/types';
import { t } from '../../i18n';

/** Display names of the rates and checks that suites produce. */
const LABELS: Record<string, string> = {
  json_valid: t('Valid JSON'),
  schema_valid: t('All fields there'),
  enum_valid: t('Values of the list'),
  match: t('Accuracy'),
  determinism: t('Same answer twice'),
  security_recall: t('Problems found'),
  finding_precision: t('Findings that are true'),
  faithfulness: t('Faithfulness'),
  judge: t('Judge says good'),
  service: t('Own service says good'),
  latency_p95: t('Speed'),
  latency: t('Speed'),
  tokens: t('Tokens'),
  vs_first_live: t('Not worse than the first live version'),
  vs_baseline: t('Against live'),
};

export function metricLabel(name: string): string {
  if (name.startsWith('vs_baseline:')) return name === 'vs_baseline:match' ? t('Against live') : t('{0} against live', metricLabel(name.slice('vs_baseline:'.length)));
  return LABELS[name] ?? name.replaceAll('_', ' ');
}

/** The rate a check is about: rate checks share the name of their rate. */
export function rateOf(summary: GateSummary, check: CheckSummary): RateSummary | undefined {
  const name = check.kind === 'paired' ? (check.name.split(':')[1] ?? 'match') : check.name;
  return summary.rates.find((rate) => rate.name === name);
}

/** The headline rate of a gate for list views: schema compliance first. */
export function headlineRate(summary: GateSummary | null | undefined, ...names: string[]): RateSummary | undefined {
  for (const name of names) {
    const rate = summary?.rates.find((item) => item.name === name);
    if (rate) return rate;
  }
  return undefined;
}

/** The rule of a check in words, from its kind and threshold. */
export function checkRule(check: CheckSummary): string {
  if (check.threshold === null || check.threshold === undefined) return '';
  switch (check.kind) {
    case 'rate':
      return t('sure of at least {0}%', (check.threshold * 100).toFixed(0));
    case 'latency':
      return t('p95 at most {0} s', check.threshold);
    case 'paired':
      return t('at most {0} points worse', Math.abs(check.threshold * 100).toFixed(0));
    default:
      return t('threshold {0}', check.threshold);
  }
}

/** A threshold of a suite file in words, e.g. {min_ci_lower: 0.7}. */
export function thresholdRule(threshold: Record<string, unknown>): string {
  const parts: string[] = [];
  if (typeof threshold.min_ci_lower === 'number') parts.push(t('sure of {0}%', (threshold.min_ci_lower * 100).toFixed(0)));
  if (typeof threshold.p95_max_s === 'number') parts.push(t('p95 at most {0} s', threshold.p95_max_s));
  if (typeof threshold.margin === 'number') parts.push(t('at most {0} points', (threshold.margin * 100).toFixed(0)));
  else if (typeof threshold.alpha === 'number') parts.push(t('not worse'));
  return parts.join(' · ') || JSON.stringify(threshold);
}
