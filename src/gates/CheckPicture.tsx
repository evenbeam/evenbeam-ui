import { IntervalLine } from '../components/ui';
import { Wilson } from '../help/Wilson';
import { t } from '../i18n';
import { cn } from '../lib/utils';

/** Seconds of some answers; the slow ones are at the right. */
const TIMES = [0.9, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.1, 2.6, 3.9];

/** An example of what a check looks at: a rate with few and many questions, times or two versions. */
export function CheckPicture({ name, limit }: { name: string; limit?: number }) {
  const label = t('Example');
  if (name === 'latency')
    return (
      <div className="flex flex-col gap-2">
        <p className="text-sm text-ink">{t('10 answers, the slowest at the end')}</p>
        <div role="img" aria-label={label} className="eb-art-play flex h-20 items-end gap-1.5">
          {TIMES.map((seconds, index) => (
            <span key={seconds} style={{ height: `${(seconds / 4) * 100}%` }} className={cn('eb-art-rise flex-1 rounded-t', index === TIMES.length - 1 ? 'bg-primary-400' : 'bg-nd-bg')} />
          ))}
        </div>
        <p className="text-[13px] text-ink-muted">{t('The gate looks at the slow end: 95 of 100 answers are faster.')}</p>
      </div>
    );
  if (name === 'vs_baseline')
    return (
      <div className="flex flex-col gap-2 text-[13px] text-ink-muted">
        <p className="text-sm text-ink">{t('live version')}</p>
        <IntervalLine lower={0.8} upper={0.97} point={0.9} min={0.5} tone="nd" label={t('live version')} />
        <p className="text-sm text-ink">{t('new version')}</p>
        <IntervalLine lower={0.77} upper={0.95} point={0.88} min={0.5} tone="pass" label={t('new version')} />
        <p>{t('The same questions for both. A little worse is still good.')}</p>
      </div>
    );
  const few = Wilson.interval(19, 20);
  const many = Wilson.interval(71, 75);
  const percent = (value: number) => Math.round(value * 100);
  const line = (band: { lower: number; upper: number }, point: number) => (
    <IntervalLine {...band} point={point} threshold={limit} min={0.4} tone={limit !== undefined && band.lower < limit ? 'fail' : 'pass'} label={t('interval {0} to {1}', band.lower.toFixed(2), band.upper.toFixed(2))} />
  );
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2 text-[13px] text-ink-muted">
      <p className="text-sm text-ink">{t('{0} questions, {1} right', 20, 19)}</p>
      {line(few, 0.95)}
      <p>{t('95% here means: the real rate is between {0}% and {1}%.', percent(few.lower), percent(few.upper))}</p>
      {line(many, 71 / 75)}
      <p>{t('With 75 questions the same 95% says much more.')}</p>
    </div>
  );
}
