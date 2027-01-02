import { cn } from '../../lib/utils';

/**
 * A rate interval on a 0–1 track with the threshold as a red line
 * (canvas: Fleet cards, gate rows, gate hero).
 */
export function IntervalTrack({
  lower,
  upper,
  point,
  threshold,
  tone,
  size = 'md',
  label,
  min = 0,
  max = 1,
}: {
  lower: number;
  upper: number;
  point?: number;
  threshold?: number | null;
  tone: 'pass' | 'fail' | 'nd' | 'run';
  size?: 'sm' | 'md' | 'lg';
  label: string;
  min?: number;
  max?: number;
}) {
  const at = (value: number) => `${Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100))}%`;
  const bar = { pass: 'bg-pass-bar', fail: 'bg-fail-bar', nd: 'bg-ink-muted', run: 'bg-primary-500' }[tone];
  const box = { sm: 'h-2 rounded', md: 'h-2.5 rounded-[5px]', lg: 'h-7 rounded-lg' }[size];
  const fill = { sm: 'top-px h-1.5 rounded-[3px]', md: 'top-0.5 h-1.5 rounded-[3px]', lg: 'top-2 h-3 rounded-md' }[size];
  return (
    <div role="img" aria-label={label} className={cn('relative w-full bg-track', box)}>
      {threshold !== null && threshold !== undefined && (
        <div className={cn('absolute w-0.5 bg-[#ef4444]', size === 'lg' ? '-top-1.5 -bottom-1.5' : '-top-[3px] -bottom-[3px]')} style={{ left: at(threshold) }} />
      )}
      <div
        className={cn('absolute', fill, bar, tone === 'run' ? 'eb-slide' : 'eb-art-grow')}
        style={{ left: at(lower), width: `calc(${at(upper)} - ${at(lower)})`, minWidth: 4 }}
      />
      {point !== undefined && size === 'lg' && <div className="absolute top-1 h-5 w-1 -translate-x-1/2 rounded-sm bg-strong" style={{ left: at(point) }} />}
    </div>
  );
}

/** The same interval as a thin line with a dot: for the rows of a table (canvas: Fleet). */
export function IntervalLine({ lower, upper, point, threshold, tone, label, min }: { lower: number; upper: number; point: number; threshold?: number | null; tone: 'pass' | 'fail' | 'nd'; label: string; min: number }) {
  const at = (value: number) => `${Math.max(0, Math.min(1, (value - min) / (1 - min))) * 100}%`;
  const bar = { pass: 'bg-pass-bar', fail: 'bg-fail-bar', nd: 'bg-ink-muted' }[tone];
  return (
    <div role="img" aria-label={label} className="relative h-6 w-full">
      <div className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded bg-track" />
      <div className={cn('absolute top-1/2 h-2 min-w-1 -translate-y-1/2 rounded', bar)} style={{ left: at(lower), width: `calc(${at(upper)} - ${at(lower)})` }} />
      {threshold !== null && threshold !== undefined && <div className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-[#ef4444]" style={{ left: at(threshold) }} />}
      <div className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-1 ring-black/25" style={{ left: at(point) }} />
    </div>
  );
}

/** A plain progress bar (canvas: runs, quotas). */
export function Progress({ value, tone = 'amber', label }: { value: number; tone?: 'amber' | 'pass' | 'fail' | 'nd' | 'run'; label: string }) {
  const bar = { amber: 'bg-primary-500', pass: 'bg-pass-bar', fail: 'bg-fail-bar', nd: 'bg-ink-muted', run: 'bg-primary-500' }[tone];
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)} className="h-1.5 overflow-hidden rounded-[3px] bg-track">
      <div className={cn('h-1.5 rounded-[3px] transition-[width] duration-500', bar, tone === 'run' && 'eb-slide')} style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </div>
  );
}
