import { Segmented } from '../../components/ui';

interface ChoiceRowProps {
  label: string;
  hint: string;
  value: number;
  options: number[];
  words: (value: number) => string;
  onChange: (value: number) => void;
}

/** A small number as buttons. A value from a file that is not one of them gets its own button. */
export function ChoiceRow({ label, hint, value, options, words, onChange }: ChoiceRowProps) {
  const all = [...new Set([...options, value])].sort((a, b) => a - b);
  return (
    <div className="flex flex-col items-start gap-2">
      <span className="text-sm text-ink">{label}</span>
      <Segmented label={label} value={String(value)} options={all.map((option) => ({ value: String(option), label: words(option) }))} onChange={(next) => onChange(Number(next))} />
      <span className="text-xs text-ink-muted">{hint}</span>
    </div>
  );
}
