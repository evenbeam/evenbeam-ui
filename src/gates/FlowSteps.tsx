import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { GateRun, Run, StepResult, StepSummary } from '../api/types';
import { Button, Card, CardHeader, HelpTip, Mono, Table, Td, Th } from '../components/ui';
import { Line, StepOutput } from '../flow/FlowTry';
import { FlowDraft } from '../flow/FlowDraft';
import { t } from '../i18n';
import { formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import { WrongAnswers } from './WrongAnswers';

/** Where a wrong answer comes from, for an agent with more than one step (canvas: Gate). */
export function FlowSteps({ gate, run }: { gate: GateRun; run: Run | undefined }) {
  const steps = gate.summary?.steps ?? [];
  const wrong = useMemo(() => (run ? WrongAnswers.of(run) : []), [run]);
  if (!steps.length) return null;
  return (
    <>
      <Card className="overflow-hidden">
        <CardHeader
          title={t('Steps')}
          actions={
            <HelpTip
              label={t('What decides')}
              title={t('What decides')}
              align="right"
              text={`${t('PASS or FAIL comes from the last answer only. The numbers of the steps show the reason. They do not change the verdict.')} ${t('The count of right documents needs the dataset field')} ${FlowDraft.EXPECTED_SOURCE}. ${t('It holds a phrase that only the right piece has. Without it the column stays empty.')}`}
            />
          }
        />
        <Table>
          <thead>
            <tr>
              <Th>{t('Step')}</Th>
              <Th>{t('Error')}</Th>
              <Th>{t('Time p95')}</Th>
              <Th>{t('In wrong answers')}</Th>
              <Th>{t('What was seen')}</Th>
            </tr>
          </thead>
          <tbody>
            {steps.map((step) => (
              <StepRow key={step.name} step={step} worst={Math.max(...steps.map((item) => item.wrong_here ?? 0))} last={step === steps[steps.length - 1]} />
            ))}
          </tbody>
        </Table>
      </Card>
      {wrong.length > 0 && <OneQuestion wrong={wrong} />}
    </>
  );
}

function StepRow({ step, worst, last }: { step: StepSummary; worst: number; last: boolean }) {
  const here = step.wrong_here ?? null;
  return (
    <tr>
      <Td>
        <Mono className="text-link">{step.name}</Mono>
      </Td>
      <Td className={cn(step.errors > 0 && 'font-semibold text-fail')}>
        {step.errors} / {step.n}
      </Td>
      <Td>{step.p95_s === null || step.p95_s === undefined ? '–' : formatSeconds(step.p95_s)}</Td>
      <Td className={cn(here !== null && here > 0 && here === worst && 'font-bold text-fail')}>{here === null ? '–' : `${here} / ${step.wrong_answers}`}</Td>
      <Td>{seen(step, here, last)}</Td>
    </tr>
  );
}

function seen(step: StepSummary, here: number | null, last: boolean): string {
  if (!step.wrong_answers) return t('No wrong answer');
  if (step.kind === 'model' && !last) return t('The dataset has no right answer for this step');
  if (here === null) return t('The questions do not name their document');
  if (step.kind === 'search') return here ? t('The right document was not in the pieces') : t('The right document was always there');
  return here ? t('The right document came, the answer is still wrong') : t('No wrong answer with the right document');
}

function OneQuestion({ wrong }: { wrong: WrongAnswers[] }) {
  const [at, setAt] = useState(0);
  const row = wrong[Math.min(at, wrong.length - 1)];
  return (
    <Card className="overflow-hidden">
      <CardHeader
        title={t('One wrong question, step by step')}
        actions={
          wrong.length > 1 && (
            <span className="flex items-center gap-2 text-[13px] text-ink-muted">
              <Button size="sm" aria-label={t('Previous question')} disabled={at === 0} onClick={() => setAt(at - 1)}>
                <ChevronLeft aria-hidden className="size-4" />
              </Button>
              <span role="status">{t('{0} of {1}', at + 1, wrong.length)}</span>
              <Button size="sm" aria-label={t('Next question')} disabled={at >= wrong.length - 1} onClick={() => setAt(at + 1)}>
                <ChevronRight aria-hidden className="size-4" />
              </Button>
            </span>
          )
        }
      />
      <dl key={row.id} className="eb-enter">
        {row.asked.map(([name, value]) => (
          <Line key={name} name={name}>
            {value}
          </Line>
        ))}
        {row.steps.map((step, index) => (
          <Line key={step.name} name={step.name} seconds={step.latency_s}>
            <StepOutput step={step} />
            <Expected step={step} source={row.source} answer={index === row.steps.length - 1 ? row.expected : null} />
          </Line>
        ))}
      </dl>
    </Card>
  );
}

function Expected({ step, source, answer }: { step: StepResult; source: string | null; answer: string | null }) {
  if (step.source_found === false && source) return <span className="block text-fail">{t('Expected document: {0}', source)}</span>;
  if (answer) return <span className="block text-fail">{t('Expected: {0}', answer)}</span>;
  return null;
}
