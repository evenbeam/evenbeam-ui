import { t } from '../i18n';
import { formatSeconds } from '../lib/format';
import type { RunTimes } from './RunTimes';

/** Where the time of the run went, as bars on one clock (canvas: Studio, times). */
export function TimesPane({ times }: { times: RunTimes }) {
  const at = (seconds: number) => `${(seconds / Math.max(times.total, 0.001)) * 100}%`;
  return (
    <ul aria-label={t('Times')} className="eb-art-play flex flex-col gap-3 px-6 py-5">
      {times.bars.map((bar) => (
        <li key={bar.name} className="grid grid-cols-[9rem_minmax(0,1fr)_4.5rem] items-center gap-x-4 gap-y-1 text-[13px] md:grid-cols-[10rem_minmax(0,1fr)_4.5rem_13rem]">
          <span className="truncate text-ink">{bar.name}</span>
          <span aria-hidden className="relative block h-3 overflow-hidden rounded-md bg-track">
            <span className="eb-art-grow absolute inset-y-0 min-w-1.5 rounded-md" style={{ left: at(Math.min(bar.start, times.total * 0.994)), width: at(bar.end - bar.start), background: bar.colour }} />
          </span>
          <span className="text-right font-mono text-ink">{formatSeconds(bar.end - bar.start)}</span>
          <span className="col-start-2 text-xs text-ink-muted md:col-start-auto">{bar.note}</span>
        </li>
      ))}
    </ul>
  );
}
