import type { ReactNode } from 'react';

/** The form on the left, what it means for this workflow on the right. */
export function SettingsSplit({ title, side, children }: { title: string; side: ReactNode; children: ReactNode }) {
  return (
    <div className="grid h-full xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <div className="flex min-w-0 flex-col gap-4 px-6 py-5">{children}</div>
      <aside aria-label={title} className="flex min-w-0 flex-col gap-3 border-t border-line px-6 py-5 xl:border-t-0 xl:border-l">
        <h3 className="text-[13px] text-ink-muted">{title}</h3>
        {side}
      </aside>
    </div>
  );
}

/** A number with a slider, its value and a word about it. */
export function SliderRow({ label, value, shown, note, min, max, step, onChange }: { label: string; value: number; shown: string; note?: string; min: number; max: number; step: number; onChange: (value: number) => void }) {
  return (
    <label className="grid grid-cols-[minmax(7rem,10rem)_minmax(0,1fr)_3.5rem] items-center gap-x-4 gap-y-1 text-sm text-ink sm:grid-cols-[minmax(7rem,10rem)_minmax(0,1fr)_3.5rem_8rem]">
      <span>{label}</span>
      <input type="range" aria-label={label} aria-valuetext={shown} min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} className="w-full accent-primary-500" />
      <span className="text-right font-semibold text-strong">{shown}</span>
      <span className="col-start-2 text-xs text-ink-muted sm:col-start-auto">{note}</span>
    </label>
  );
}
