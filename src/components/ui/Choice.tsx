import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

export interface ChoiceOption<T extends string> {
  value: T;
  label: ReactNode;
}

/** Filters of a list in one box; the chosen one is filled. */
export function Chips<T extends string>({ label, options, value, onChange }: { label: string; options: ChoiceOption<T>[]; value: T; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-0.5 rounded-[10px] border border-line bg-surface p-[3px]">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn('min-h-[30px] rounded-[7px] px-2.5 text-[13px] transition-colors', value === option.value ? 'bg-chip font-semibold text-chip-ink' : 'text-ink-muted hover:text-ink')}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Tabs in a pill (canvas: gate runs, observability window). */
export function Segmented<T extends string>({ label, options, value, onChange }: { label: string; options: ChoiceOption<T>[]; value: T; onChange: (value: T) => void }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 rounded-[10px] border border-line bg-surface p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'min-h-[34px] rounded-lg px-3.5 text-[13px] font-semibold transition-colors',
            value === option.value ? 'bg-chip text-chip-ink' : 'text-ink-muted hover:text-ink',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
