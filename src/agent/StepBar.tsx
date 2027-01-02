import { t } from '../i18n';
import { cn } from '../lib/utils';

export type StepTone = 'done' | 'now' | 'bad' | 'open';

export interface BarStep {
  name: string;
  /** A date, a number or what it waits for. */
  note?: string;
  tone: StepTone;
}

const BARS: Record<StepTone, string> = { done: 'bg-done', now: 'bg-primary-500', bad: 'bg-fail-bar', open: 'bg-track' };
const WORDS: Record<StepTone, string> = { done: t('(done)'), now: t('(next)'), bad: t('(failed)'), open: '' };

/** The way of a version or of a gate as lines with names (canvas: Agent, Gate). */
export function StepBar({ label, steps }: { label: string; steps: BarStep[] }) {
  return (
    <ol aria-label={label} className="grid gap-x-2 gap-y-3" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${steps.length > 4 ? 104 : 120}px), 1fr))` }}>
      {steps.map((step) => (
        <li key={step.name} aria-current={step.tone === 'now' ? 'step' : undefined} className="flex min-w-0 flex-col gap-2">
          <span aria-hidden className={cn('h-1 rounded-sm transition-colors duration-500', BARS[step.tone])} />
          <span className="flex flex-wrap items-baseline gap-x-2 text-xs">
            <span className={cn('font-semibold', step.tone === 'open' ? 'text-ink-muted' : 'text-strong')}>{step.name}</span>
            {step.note && <span className="text-ink-muted">{step.note}</span>}
            {WORDS[step.tone] && <span className="sr-only">{WORDS[step.tone]}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}
