import { t } from '../i18n';
import { LimitField } from './LimitField';
import { Limits, type Limit } from './Limits';

/** A limit to drag: what the gate before asks, and how many questions this one needs (canvas: Own gate). */
export function LimitSlider({ limit, base, onChange }: { limit: Limit; base: string; onChange: (value: number) => void }) {
  const value = limit.value!;
  const [least, most] = Limits.range(limit.id);
  return (
    <div className="flex flex-col gap-2 border-t border-line py-4 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="min-w-36 flex-1 text-sm font-semibold text-strong">{limit.name}</span>
        <LimitField limit={limit} value={value} onChange={onChange} />
      </div>
      <input
        type="range"
        aria-label={t('How strict: {0}', limit.name)}
        aria-valuetext={Limits.words(limit.id, value)}
        min={least}
        max={most}
        step={limit.id === Limits.TIME ? 1 : 0.01}
        value={value}
        onChange={(event) => onChange(Limits.inside(limit.id, Number(event.target.value)))}
        className="w-full accent-primary-500"
      />
      <span className="flex justify-between gap-3 text-xs text-ink-muted">
        <span>{limit.before === undefined ? t('not in {0}', base) : t('{0} in {1}', Limits.words(limit.id, limit.before), base)}</span>
        <span>{t('needs {0} questions', Limits.rowsFor(limit.id, value))}</span>
      </span>
    </div>
  );
}
