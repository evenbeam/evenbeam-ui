import type { PersonLimits } from '../api/types';
import { Card, CardHeader } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';

/** The tokens of all people in the last seven days; today in amber. */
export function WeekTokens({ days }: { days: NonNullable<PersonLimits['days']> }) {
  const most = Math.max(...days.map((day) => day.tokens), 0);
  if (most === 0) return null;
  return (
    <Card>
      <CardHeader title={t('All people, last 7 days')} note={t('tokens, thousand')} />
      <ol aria-label={t('All people, last 7 days')} className="flex h-56 items-end gap-2 px-[18px] pb-4">
        {days.map(({ day, tokens }, at) => (
          <li key={day} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5 text-xs text-ink-muted tabular-nums">
            <span className="text-ink">{Math.round(tokens / 1000)}</span>
            <span aria-hidden className={cn('eb-art-rise w-full rounded-t-md', at === days.length - 1 ? 'bg-primary-500' : 'bg-line-strong')} style={{ height: `${Math.max(1, (tokens / most) * 78)}%` }} />
            <span>{Number(day.slice(8))}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
