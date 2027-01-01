import type { Version } from '../api/types';
import { StageBadge, VerdictBadge } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';

const SHOWN = 4;

/** The live version and the newest ones as one row of choices; the rest are in the Versions tab. */
export function VersionPicker({ versions, selected, onChoose }: { versions: Version[]; selected: number; onChoose: (number: number) => void }) {
  // The live version and the chosen one always have a place.
  const needed = versions.filter((version) => version.stage === 'production' || version.number === selected);
  const newest = versions.filter((version) => !needed.includes(version)).slice(0, Math.max(0, SHOWN - needed.length));
  const shown = [...needed, ...newest].sort((a, b) => b.number - a.number);
  return (
    <div role="radiogroup" aria-label={t('Version')} className="flex flex-wrap gap-1.5 rounded-xl border border-line bg-surface p-1">
      {shown.map((version) => (
        <button
          key={version.number}
          type="button"
          role="radio"
          aria-checked={version.number === selected}
          onClick={() => onChoose(version.number)}
          className={cn('flex min-h-9 items-center gap-2 rounded-lg px-3 text-[13px] transition-colors', version.number === selected ? 'bg-chip text-chip-ink' : 'text-ink-muted hover:text-ink')}
        >
          <span className="font-semibold" title={version.label || undefined}>
            v{version.number}
          </span>
          {(version.stage === 'production' || version.stage === 'candidate') && <StageBadge stage={version.stage} />}
          {version.last_gate && <VerdictBadge verdict={version.last_gate} />}
        </button>
      ))}
    </div>
  );
}
