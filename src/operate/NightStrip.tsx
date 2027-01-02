import type { VersionNights } from '../api/types';
import { t } from '../i18n';
import { formatDate } from '../lib/format';
import { cn } from '../lib/utils';

type Night = VersionNights['nights'][number];
const PLACES = 14;

function look(night: Night): { colour: string; word: string } {
  if (night.outcome === 'skipped') return { colour: 'bg-line-strong', word: t('nothing changed') };
  if (night.outcome === 'error') return { colour: 'bg-fail-bar', word: t('could not start') };
  if (night.verdict === 'PASS') return { colour: 'bg-pass-bar', word: 'PASS' };
  if (night.verdict === null) return { colour: 'bg-primary-500', word: t('running') };
  return { colour: 'bg-fail-bar', word: night.verdict };
}

/** The last checks of one version, the newest on the right. An empty place is a night without a check. */
export function NightStrip({ nights }: { nights: Night[] }) {
  const empty = Math.max(0, PLACES - nights.length);
  return (
    <ol aria-label={t('Last checks')} className="flex gap-[3px]">
      {Array.from({ length: empty }, (_, at) => (
        <li key={`empty-${at}`} aria-hidden className="h-[22px] w-[17px] rounded-[4px] border border-line" />
      ))}
      {nights.map((night) => {
        const { colour, word } = look(night);
        const text = `${formatDate(night.started_at)}: ${word}`;
        return (
          <li key={night.night_id} title={`${text}. ${t(night.reason)}`} className={cn('h-[22px] w-[17px] rounded-[4px]', colour)}>
            <span className="sr-only">{text}</span>
          </li>
        );
      })}
    </ol>
  );
}
