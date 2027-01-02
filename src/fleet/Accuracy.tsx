import { IntervalLine } from '../components/ui';
import { t } from '../i18n';
import type { HeadlineRate } from './AgentRelease';

/** The rows of one table share one scale, so their bars can be compared. */
export class AccuracyScale {
  private static readonly USUAL = 0.4;

  static start(rates: (HeadlineRate | undefined)[]): number {
    const lows = rates.flatMap((found) => (found ? [found.rate.lower, found.check?.threshold ?? 1] : []));
    return lows.some((low) => low < AccuracyScale.USUAL) ? 0 : AccuracyScale.USUAL;
  }
}

/** How good a version is: the rate, what is sure of it, and the limit (canvas: Fleet). */
export function Accuracy({ rate: found, start, none }: { rate: HeadlineRate | undefined; start: number; none?: string }) {
  if (!found) return <span className="text-xs text-ink-muted">{none ?? t('no result yet')}</span>;
  const { rate, check, label } = found;
  const limit = check?.threshold;
  const has = limit !== null && limit !== undefined;
  const text = has ? t('sure of {0}, limit {1}', rate.lower.toFixed(2), limit.toFixed(2)) : t('sure of {0}', rate.lower.toFixed(2));
  return (
    <div className="flex min-w-40 flex-col" title={`${label} ${rate.proportion.toFixed(2)} [${rate.lower.toFixed(2)}, ${rate.upper.toFixed(2)}] · n=${rate.n}`}>
      <IntervalLine
        lower={rate.lower}
        upper={rate.upper}
        point={rate.proportion}
        threshold={limit}
        min={start}
        tone={has && rate.lower < limit ? (check?.verdict === 'NOT_ENOUGH_DATA' ? 'nd' : 'fail') : 'pass'}
        label={t('interval {0} to {1}', rate.lower.toFixed(2), rate.upper.toFixed(2))}
      />
      <span className="text-xs whitespace-nowrap text-ink-muted">
        <span className="mr-2 font-mono text-ink">{rate.proportion.toFixed(2)}</span>
        {text}
      </span>
    </div>
  );
}
