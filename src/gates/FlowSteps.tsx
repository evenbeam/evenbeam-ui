import { useMemo, useState } from 'react';
import type { GateRun, Run, StepResult, StepSummary } from '../api/types';
import { Card, CardHeader, Mono, SelectField, Table, Td, Th } from '../components/ui';
import { Line, StepOutput } from '../flow/FlowTry';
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
        <CardHeader title={t('Steps')} note={t('every question went through the whole flow')} />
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
      <div id="wrong" className="grid scroll-mt-20 items-start gap-3.5 lg:grid-cols-[3fr_2fr]">
        {wrong.length > 0 && <OneQuestion wrong={wrong} />}
        <Card>
          <CardHeader title={t('What decides')} />
          <div className="flex flex-col gap-3 border-t border-line px-[18px] py-3.5 text-sm text-ink-soft">
            <p>{t('PASS or FAIL comes from the last answer only. The numbers of the steps show the reason. They do not change the verdict.')}</p>
            <p>
              {t('The count of right documents needs the dataset field')} <Mono className="text-link">expected_source</Mono>. {t('It holds a phrase that only the right piece has. Without it the column stays empty.')}
            </p>
          </div>
        </Card>
      </div>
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
        note={wrong.length === 1 ? row.id : undefined}
        actions={
          wrong.length > 1 && (
            <div className="w-56 max-w-full">
              <SelectField label={t('Question')} value={at} onChange={(event) => setAt(Number(event.target.value))}>
                {wrong.map((item, index) => (
                  <option key={item.id} value={index}>
                    {item.id}
                  </option>
                ))}
              </SelectField>
            </div>
          )
        }
      />
      <dl key={row.id}>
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
