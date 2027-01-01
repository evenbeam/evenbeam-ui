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

/** The names of the steps over a form; the ones before the open one have a check mark. */
export function StepNames({ names, at, closed, onStep }: { names: string[]; at: number; closed: (index: number) => boolean; onStep: (at: number) => void }) {
  return (
    <ol aria-label={t('Steps')} className="flex flex-wrap gap-x-5 gap-y-2">
      {names.map((name, index) => (
        <li key={name} aria-current={index === at ? 'step' : undefined}>
          <button
            type="button"
            disabled={closed(index)}
            onClick={() => onStep(index)}
            className={cn('flex min-h-8 items-center gap-2 text-left text-[13px] enabled:cursor-pointer enabled:hover:text-ink', index === at ? 'font-semibold text-strong' : 'text-ink-muted')}
          >
            <span aria-hidden className={cn('grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold', index === at ? 'bg-primary-500 text-[#1e1b4b]' : index < at ? 'bg-well text-done' : 'bg-chip text-ink-soft')}>
              {index < at ? <Check className="size-3.5" /> : index + 1}
            </span>
            {name}
          </button>
        </li>
      ))}
    </ol>
  );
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
      <StepNames names={steps.map((item) => item.title)} at={at} closed={(index) => index >= at || index < first || busy} onStep={onStep} />
      <div key={at} className="eb-enter flex flex-col gap-4 rounded-2xl border border-line bg-surface p-6">
        <div>
          <h2 className="text-lg font-semibold text-strong">{step.title}</h2>
          {step.why && <p className="mt-1 text-sm text-ink-muted">{step.why}</p>}
        </div>
        {step.content}
        {Boolean(error) && <ErrorState error={error} />}
        <div className="-mx-6 flex flex-wrap justify-between gap-3 border-t border-line px-6 pt-4">
          {at > first ? (
            <Button variant="ghost" onClick={() => onStep(at - 1)} disabled={busy}>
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
