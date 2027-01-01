import { CostNote } from '../spend/CostNote';
import { FlowTokens } from '../spend/FlowTokens';
import type { FlowDraft } from './FlowDraft';
import { Play } from 'lucide-react';
import type { FormEvent } from 'react';
import type { FlowAnswer, StepResult } from '../api/types';
import { Button, Card, CardHeader, ErrorState, LongWait, TextAreaField } from '../components/ui';
import { t } from '../i18n';
import { formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';

interface FlowTryProps {
  project: string;
  flow: FlowDraft;
  inputs: string[];
  fields: Record<string, string>;
  onField: (name: string, value: string) => void;
  onTry: () => void;
  busy: boolean;
  /** The flow cannot run yet. */
  blocked: boolean;
  error: Error | null;
  answer: FlowAnswer | undefined;
  /** The question of ``answer``. */
  asked: Record<string, string>;
}

/** One question through the flow: what each step gave, and how long it took. */
export function FlowTry({ project, flow, inputs, fields, onField, onTry, busy, blocked, error, answer, asked }: FlowTryProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onTry();
  };
  const empty = inputs.some((name) => !fields[name]?.trim());
  return (
    <Card aria-label={t('Try')} className="overflow-hidden">
      <CardHeader title={t('What each step gave')} note={answer && [t('total {0}', formatSeconds(answer.latency_s)), answer.load_s && t('+ {0} model load', formatSeconds(answer.load_s))].filter(Boolean).join(' · ')} />
      <form onSubmit={submit} className="flex flex-col gap-3 border-t border-line p-[18px]">
        {inputs.map((name) => (
          <TextAreaField key={name} label={name} rows={2} className="min-h-14 font-sans text-sm" value={fields[name] ?? ''} onChange={(event) => onField(name, event.target.value)} />
        ))}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="primary" busy={busy} disabled={blocked || empty}>
          <Play aria-hidden className="size-4" /> {t('Try')}
          </Button>
          <CostNote project={project} work={blocked || empty ? null : FlowTokens.of(flow, fields)} />
        </div>
      </form>
      {busy && <LongWait />}
      {error && <ErrorState error={error} />}
      {answer && (
        <dl aria-live="polite">
          {Object.entries(asked).map(([name, value]) => (
            <Line key={name} name={name}>
              {value}
            </Line>
          ))}
          {answer.steps.map((step) => (
            <Line key={step.name} name={step.name} seconds={step.latency_s}>
              <StepOutput step={step} />
            </Line>
          ))}
        </dl>
      )}
      {answer && answer.steps.length > 0 && <Share steps={answer.steps} />}
    </Card>
  );
}

/** Which step took the time. */
function Share({ steps }: { steps: StepResult[] }) {
  const total = steps.reduce((sum, step) => sum + step.latency_s, 0);
  const slowest = steps.reduce((most, step) => (step.latency_s > most.latency_s ? step : most));
  return (
    <div className="flex flex-col gap-2 border-t border-line px-[18px] py-3.5">
      <span aria-hidden className="eb-art-play flex h-2 gap-1">
        {steps.map((step) => (
          <span key={step.name} className={cn('eb-art-grow h-2 min-w-1 rounded', step.kind === 'search' ? 'bg-primary-500' : 'bg-[#a78bfa]')} style={{ flex: step.latency_s / Math.max(total, 0.001) }} />
        ))}
      </span>
      <span className="text-xs text-ink-muted">{steps.length === 1 ? t('{0} in all', formatSeconds(total)) : t('{0} in all, {1} takes most of it', formatSeconds(total), slowest.name)}</span>
    </div>
  );
}

export function Line({ name, seconds, children }: { name: string; seconds?: number; children: React.ReactNode }) {
  return (
    <div className="eb-enter grid grid-cols-[minmax(5rem,7rem)_1fr_auto] gap-3 border-t border-line px-[18px] py-3 text-sm">
      <dt className="truncate font-mono text-[13px] text-link" title={name}>
        {name}
      </dt>
      <dd className="min-w-0 break-words whitespace-pre-wrap text-ink">{children}</dd>
      <dd className="text-[13px] text-ink-muted">{seconds !== undefined && formatSeconds(seconds)}</dd>
    </div>
  );
}

/** The text of a step, the pieces of a search, or why it failed. */
export function StepOutput({ step }: { step: StepResult }) {
  if (step.error) return <span className="text-fail">{step.error}</span>;
  if (step.kind === 'model') {
    return (
      <>
        {step.output}
        {step.cut && <span className="block text-xs text-warn">{t('The answer was cut at the token limit.')}</span>}
      </>
    );
  }
  const pieces = step.pieces ?? [];
  if (!pieces.length) return <span className="text-warn">{t('No piece found.')}</span>;
  const text = pieces[0].replaceAll(/\s+/g, ' ');
  const first = text.length > 120 ? `${text.slice(0, 120)}…` : text;
  return (
    <details>
      <summary className="cursor-pointer">{pieces.length === 1 ? t('1 piece: “{0}”', first) : t('{0} pieces: “{1}”', pieces.length, first)}</summary>
      <ol className="mt-2 list-decimal space-y-2 pl-5 text-[13px] text-ink-soft">
        {pieces.map((piece, index) => (
          <li key={index}>{piece}</li>
        ))}
      </ol>
    </details>
  );
}
