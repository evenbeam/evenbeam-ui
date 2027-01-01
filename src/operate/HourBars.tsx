import type { ObservabilityReport } from '../api/types';
import { Card } from '../components/ui';
import { I18n, t } from '../i18n';
import { cn } from '../lib/utils';

/** The requests of the last 24 hours, one bar for each hour. */
export function HourBars({ hours }: { hours: ObservabilityReport['hours'] }) {
  const all = hours ?? [];
  const most = Math.max(...all.map((hour) => hour.requests), 0);
  if (most === 0) return null;
  const busiest = all.find((hour) => hour.requests === most)!;
  const clock = (at: string) => new Date(at).toLocaleTimeString(I18n.language, { hour: '2-digit', minute: '2-digit', hour12: false });
  return (
    <Card className="flex flex-col gap-4 px-5 py-[18px]">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-strong">{t('Requests by hour')}</h2>
        <span className="text-[13px] text-ink-muted">{t('most at {0}: {1}', clock(busiest.at), most.toLocaleString())}</span>
      </div>
      <ol aria-label={t('Requests by hour')} className="flex h-28 flex-1 items-end gap-1">
        {all.map((hour) => {
          const text = t('{0}: {1} requests, {2} tokens', clock(hour.at), hour.requests.toLocaleString(), hour.tokens.toLocaleString());
          return (
            <li key={hour.at} title={text} className="flex h-full flex-1 items-end">
              <span className={cn('w-full rounded-t-[3px]', hour.requests === most ? 'bg-primary-500' : hour.requests ? 'bg-line-strong' : 'bg-track')} style={{ height: `${Math.max(2, (hour.requests / most) * 100)}%` }} />
              <span className="sr-only">{text}</span>
            </li>
          );
        })}
      </ol>
      <div aria-hidden className="flex justify-between text-xs text-ink-muted tabular-nums">
        {[0, 6, 12, 18, all.length - 1].map((at) => (
          <span key={at}>{clock(all[at].at)}</span>
        ))}
      </div>
    </Card>
  );
}
