import { Minus, Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../components/ui';
import { t } from '../i18n';
import { Limits, type Limit } from './Limits';

/** The limit of a check: two buttons for the usual steps, and a field for any other number. */
export function LimitField({ limit, value, onChange }: { limit: Limit; value: number; onChange: (value: number) => void }) {
  // Null: the field shows the limit. A text: the user writes.
  const [text, setText] = useState<string | null>(null);
  const seconds = limit.id === Limits.TIME;
  const keep = () => {
    const number = Number(text?.replace(',', '.'));
    if (text?.trim() && Number.isFinite(number)) onChange(Limits.inside(limit.id, number));
    setText(null);
  };
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-link">
      <Button size="sm" className="px-2" aria-label={t('{0}: lower number', limit.name)} onClick={() => onChange(Limits.step(limit.id, value, -1))}>
        <Minus aria-hidden className="size-3.5" />
      </Button>
      <span aria-hidden>{Limits.sign(limit.id)}</span>
      <input
        aria-label={t('Limit of {0}', limit.name)}
        inputMode="decimal"
        value={text ?? (seconds ? String(value) : value.toFixed(2))}
        onChange={(event) => setText(event.target.value)}
        onBlur={keep}
        onKeyDown={(event) => event.key === 'Enter' && keep()}
        className="h-8 w-14 rounded-lg border border-line-strong bg-canvas text-center text-[13px] text-link focus:border-primary-400 focus:outline-none"
      />
      {seconds && <span aria-hidden>s</span>}
      <Button size="sm" className="px-2" aria-label={t('{0}: higher number', limit.name)} onClick={() => onChange(Limits.step(limit.id, value, 1))}>
        <Plus aria-hidden className="size-3.5" />
      </Button>
    </span>
  );
}
