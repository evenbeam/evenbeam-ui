import { Check } from 'lucide-react';
import type { FormEvent, ReactNode } from 'react';
import { t } from '../../i18n';
import { cn } from '../../lib/utils';
import { Button } from './Button';
import { ErrorState } from './States';

export interface FormStep {
  title: string;
  /** One sentence: what to do here. */
  why?: ReactNode;
  /** False: something is missing, so the next step stays closed. */
  ready: boolean;
  content: ReactNode;
}

interface StepFormProps {
  label: string;
  steps: FormStep[];
  at: number;
  onStep: (at: number) => void;
  /** The name of the last button, e.g. "Create dataset". */
  finish: ReactNode;
  onFinish: () => void;
  /** Runs before the next step opens, e.g. a check of the server. It calls ``onStep`` by itself. */
  onNext?: (at: number) => void;
  onCancel?: () => void;
  busy?: boolean;
  error?: unknown;
  /** Steps before this one are closed, e.g. after an upload. */
  first?: number;
}

/** A long form as steps: one question at a time, with a way back. Enter goes on. */
export function StepForm({ label, steps, at, onStep, finish, onFinish, onNext, onCancel, busy = false, error, first = 0 }: StepFormProps) {
  const step = steps[at];
  const last = at === steps.length - 1;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!step.ready || busy) return;
    if (last) onFinish();
    else if (onNext) onNext(at);
    else onStep(at + 1);
  };
  return (
    <form aria-label={label} onSubmit={submit} className="mx-auto flex w-full max-w-[860px] flex-col gap-5">
      <ol aria-label={t('Steps')} className="flex flex-wrap gap-3">
        {steps.map((item, index) => (
          <li key={item.title} aria-current={index === at ? 'step' : undefined} className="min-w-[120px] flex-1">
            <button
              type="button"
              disabled={index >= at || index < first || busy}
              onClick={() => onStep(index)}
              className={cn('flex items-center gap-2.5 text-left text-[13px] enabled:cursor-pointer enabled:hover:text-ink', index === at ? 'font-semibold text-strong' : 'text-ink-muted')}
            >
              <span
                aria-hidden
                className={cn(
                  'grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-bold',
                  index < at ? 'bg-pass-bg text-pass' : index === at ? 'bg-primary-500 text-[#1e1b4b]' : 'bg-chip text-ink-soft',
                )}
              >
                {index < at ? <Check className="size-4" /> : index + 1}
              </span>
              {item.title}
            </button>
          </li>
        ))}
      </ol>
      <div key={at} className="eb-enter flex flex-col gap-4 rounded-2xl border border-line bg-surface p-6">
        <div>
          <h2 className="text-lg font-semibold text-strong">{step.title}</h2>
          {step.why && <p className="mt-1 text-sm text-ink-muted">{step.why}</p>}
        </div>
        {step.content}
        {Boolean(error) && <ErrorState error={error} />}
        <div className="flex flex-wrap justify-between gap-3 border-t border-line pt-4">
          {at > first ? (
            <Button onClick={() => onStep(at - 1)} disabled={busy}>
              {t('Back')}
            </Button>
          ) : onCancel ? (
            <Button variant="ghost" onClick={onCancel}>
              {t('Cancel')}
            </Button>
          ) : (
            <span />
          )}
          <Button type="submit" variant="primary" busy={busy} disabled={!step.ready}>
            {last ? finish : t('Next: {0}', steps[at + 1].title)}
          </Button>
        </div>
      </div>
    </form>
  );
}
