import { Database, Gavel, ListChecks, MessagesSquare } from 'lucide-react';
import type { GateRun, Run } from '../api/types';
import { Card, CardHeader } from '../components/ui';
import { ServerText } from '../api/serverText';
import { t } from '../i18n';
import { formatDate, formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import type { GateStep, StepState } from './GateSteps';

const ICONS = [Database, MessagesSquare, ListChecks, Gavel];
const LOOK: Record<StepState, string> = {
  waits: 'border-line-strong text-ink-muted',
  runs: 'border-primary-500 text-link eb-stage',
  done: 'border-pass-bar text-pass',
  failed: 'border-fail-bar text-fail',
  stopped: 'border-line-strong text-ink-muted',
};
const WORDS: Record<StepState, string> = { waits: t('waits'), runs: t('runs'), done: t('done'), failed: t('failed'), stopped: t('stopped') };

/** The four stages of a gate from left to right. The line moves into the stage that works. */
export function GateStages({ steps }: { steps: GateStep[] }) {
  return (
    <Card className="p-5">
      <ol aria-label={t('Progress')} className="grid grid-cols-4">
        {steps.map((step, index) => {
          const Icon = ICONS[index];
          return (
            <li key={step.name} title={step.what} aria-current={step.state === 'runs' ? 'step' : undefined} className="relative flex flex-col items-center gap-1.5 text-center">
              {index > 0 && (
                <span aria-hidden className="absolute top-[21px] right-[calc(50%+30px)] left-[calc(-50%+30px)] h-0.5 overflow-hidden rounded bg-track">
                  {step.state !== 'waits' && step.state !== 'stopped' && <span className={cn('block h-full', step.state === 'runs' ? 'eb-beam-in bg-primary-500' : step.state === 'failed' ? 'bg-fail-bar' : 'bg-pass-bar')} />}
                </span>
              )}
              <span className={cn('grid size-11 place-items-center rounded-full border-2 bg-surface transition-colors duration-500', LOOK[step.state])}>
                <Icon aria-hidden className="size-5" />
              </span>
              <span className="text-[13px] font-semibold text-strong">{step.name}</span>
              <span className="text-xs text-ink-muted">{step.count ? t('{0} of {1} answers', step.count.done, step.count.total) : WORDS[step.state]}</span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

/** Who started the gate, which node ended with an error, and how it ended. */
export function GateEvents({ gate, run }: { gate: GateRun; run: Run | undefined }) {
  const failed = run?.nodes.filter((node) => node.status === 'failed') ?? [];
  const seconds = run?.finished_at ? (new Date(run.finished_at).getTime() - new Date(run.created_at).getTime()) / 1000 : 0;
  const events: [when: string, who: string, what: string][] = [
    [gate.created_at, gate.created_by ?? t('schedule'), t('started gate #{0} ({1})', gate.id, t(gate.trigger))],
    ...failed.map((node): [string, string, string] => [node.finished_at ?? gate.created_at, node.node_id, node.error_message ? ServerText.say(node.error_message) : t('failed')]),
  ];
  if (gate.verdict !== null && run?.finished_at) {
    const verdict = t(gate.verdict.replaceAll('_', ' '));
    events.push([run.finished_at, t('system'), seconds > 0 ? t('{0} after {1}', verdict, formatSeconds(seconds)) : verdict]);
  }
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('What happened')} />
      <ul>
        {events.reverse().map(([when, who, what], index) => (
          <li key={index} className="grid min-h-[42px] grid-cols-[150px_110px_1fr] items-center gap-3.5 border-t border-line px-[18px] py-1.5 text-[13px]">
            <span className="text-ink-muted">{formatDate(when)}</span>
            <span className="truncate font-semibold text-strong">{who}</span>
            <span className="min-w-0 break-words">{what}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
