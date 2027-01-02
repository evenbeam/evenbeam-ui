import { ChevronLeft, ChevronRight, Workflow } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import type { GateRun, Run, StepResult } from '../api/types';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Button, Card, CardHeader, HelpTip } from '../components/ui';
import { FlowDraft } from '../flow/FlowDraft';
import { Line, StepOutput } from '../flow/FlowTry';
import { t } from '../i18n';
import { formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import { WrongAnswers } from './WrongAnswers';

const PAGE = 5;

interface WrongQuestionsProps {
  gate: GateRun;
  run: Run | undefined;
  /** Where the steps of the agent are changed. */
  studio: string;
  /** The dataset of the gate, when it is still there. */
  dataset: string | null;
}

/** Which step broke the wrong answers, the questions, and one of them step by step (canvas: Gate). */
export function WrongQuestions({ gate, run, studio, dataset }: WrongQuestionsProps) {
  const wrong = useMemo(() => (run ? WrongAnswers.of(run) : []), [run]);
  const [step, setStep] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  if (wrong.length === 0) return null;
  const many = (gate.summary?.steps?.length ?? 0) > 1;
  const shown = step ? wrong.filter((row) => row.brokeAt === step) : wrong;
  const row = shown.find((item) => item.id === chosen) ?? shown[offset] ?? shown[0];
  return (
    <>
      {many && (
        <Breaks
          gate={gate}
          wrong={wrong}
          chosen={step}
          onChoose={(name) => {
            setStep(name === step ? null : name);
            setOffset(0);
            setChosen(null);
          }}
        />
      )}
      <div className="grid items-start gap-3.5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Card className="overflow-hidden">
          <CardHeader
            title={t('Wrong questions')}
            actions={
              <span className="flex items-center gap-1 text-xs text-ink-muted">
                <span role="status">{t('{0} to {1} of {2}', offset + 1, Math.min(offset + PAGE, shown.length), shown.length)}</span>
                <Button size="sm" variant="ghost" className="px-1.5" aria-label={t('Previous page')} disabled={offset === 0} onClick={() => setOffset(offset - PAGE)}>
                  <ChevronLeft aria-hidden className="size-4" />
                </Button>
                <Button size="sm" variant="ghost" className="px-1.5" aria-label={t('Next page')} disabled={offset + PAGE >= shown.length} onClick={() => setOffset(offset + PAGE)}>
                  <ChevronRight aria-hidden className="size-4" />
                </Button>
              </span>
            }
          />
          <ul>
            {shown.slice(offset, offset + PAGE).map((item) => (
              <li key={item.id} className="border-t border-line">
                <button type="button" aria-pressed={item === row} onClick={() => setChosen(item.id)} className={cn('flex min-h-[46px] w-full items-center gap-3 px-[18px] py-2 text-left text-[13px]', item === row ? 'bg-raised/70 text-strong' : 'hover:bg-raised/40')}>
                  <span className="line-clamp-2 min-w-0 flex-1 break-words">{item.question}</span>
                  {many && <span className="font-mono text-xs text-link">{item.brokeAt}</span>}
                </button>
              </li>
            ))}
          </ul>
        </Card>
        <StepByStep key={row.id} row={row} many={many} studio={studio} dataset={dataset} />
      </div>
    </>
  );
}

/** How many of the wrong answers each step broke; a click shows only these questions. */
function Breaks({ gate, wrong, chosen, onChoose }: { gate: GateRun; wrong: WrongAnswers[]; chosen: string | null; onChoose: (step: string) => void }) {
  const steps = (gate.summary?.steps ?? []).map((step) => ({ step, count: wrong.filter((row) => row.brokeAt === step.name).length })).filter(({ step, count }) => count > 0 || step.errors > 0);
  const most = Math.max(...steps.map((item) => item.count));
  return (
    <Card className="flex flex-col gap-3 px-[18px] py-[15px]">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-semibold text-strong">{t('Where the {0} wrong answers broke', wrong.length)}</h2>
        <HelpTip
          label={t('What decides')}
          title={t('What decides')}
          text={`${t('PASS or FAIL comes from the last answer only. The numbers of the steps show the reason. They do not change the verdict.')} ${t('The count of right documents needs the dataset field')} ${FlowDraft.EXPECTED_SOURCE}. ${t('It holds a phrase of the right document.')}`}
        />
        <span className="ml-auto text-xs text-ink-muted">{t('a click shows only these questions')}</span>
      </div>
      <div className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
        {steps.map(({ step, count }) => (
          <button key={step.name} type="button" aria-pressed={chosen === step.name} onClick={() => onChoose(step.name)} className={cn('flex flex-col gap-1.5 rounded-lg text-left text-[13px]', chosen !== null && chosen !== step.name && 'opacity-55')}>
            <span className="flex w-full flex-wrap items-baseline gap-x-2.5">
              <span className="font-mono text-link">{step.name}</span>
              <span className="min-w-0 flex-1 text-ink-soft">
                {step.kind === 'search' ? t('the right document was not found') : step.errors ? t('{0} of {1} calls ended with an error', step.errors, step.n) : t('the document came, the answer is wrong')}
              </span>
              <b className="text-strong">{t('{0} of {1}', count, wrong.length)}</b>
            </span>
            <span aria-hidden className="h-2 w-full overflow-hidden rounded bg-track">
              <span className={cn('eb-art-grow block h-2 rounded', count === most ? 'bg-fail-bar' : 'bg-ink-muted')} style={{ width: `${(count / wrong.length) * 100}%` }} />
            </span>
          </button>
        ))}
      </div>
    </Card>
  );
}

function StepByStep({ row, many, studio, dataset }: { row: WrongAnswers; many: boolean; studio: string; dataset: string | null }) {
  return (
    <Card className="overflow-hidden">
      <CardHeader title={many ? t('Step by step') : t('What was wrong')} note={row.id} />
      <dl className="eb-enter">
        {row.asked.map(([name, value]) => (
          <Line key={name} name={name}>
            <span className="block max-h-40 overflow-y-auto">{value}</span>
          </Line>
        ))}
        {row.steps.map((step, index) => (
          <Line key={step.name} name={step.name} seconds={step.latency_s || undefined}>
            <StepOutput step={step} />
            <Expected step={step} source={row.source} answer={index === row.steps.length - 1 ? row.expected : null} />
          </Line>
        ))}
      </dl>
      <div className="flex flex-wrap items-center gap-3 border-t border-line px-[18px] py-3.5">
        <Link to={many ? `${studio}&step=${encodeURIComponent(row.brokeAt)}` : studio} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, BUTTON_VARIANTS.secondary, 'min-h-9')}>
          <Workflow aria-hidden className="size-4" /> {many ? t('Fix the {0} step', row.brokeAt) : t('Change the prompt')}
        </Link>
        {dataset && (
          <Link to={`${dataset}&find=${encodeURIComponent(row.id)}`} className="px-2 text-[13px] text-ink-muted hover:text-ink">
            {t('The expected answer is wrong')}
          </Link>
        )}
      </div>
    </Card>
  );
}

function Expected({ step, source, answer }: { step: StepResult; source: string | null; answer: string | null }) {
  if (step.source_found === false && source) return <span className="block text-fail">{t('The right piece was not found: “{0}”', source)}</span>;
  if (answer) return <span className="block text-fail">{t('Expected: {0}', answer)}</span>;
  return null;
}

/** The times of the steps of an agent; the slowest one explains a slow answer. */
export function StepTimes({ gate }: { gate: GateRun }) {
  const steps = gate.summary?.steps ?? [];
  if (steps.length < 2) return null;
  const most = Math.max(...steps.map((step) => step.p95_s ?? 0)) || 1;
  return (
    <Card>
      <CardHeader title={t('Time of each step')} note="p95" />
      <ul>
        {steps.map((step) => (
          <li key={step.name} className="flex min-h-[42px] items-center gap-4 border-t border-line px-[18px] py-2 text-[13px]">
            <span className="w-28 truncate font-mono text-link">{step.name}</span>
            <span aria-hidden className="h-2 flex-1 overflow-hidden rounded bg-track">
              <span className="block h-2 rounded bg-primary-500" style={{ width: `${((step.p95_s ?? 0) / most) * 100}%` }} />
            </span>
            <span className="w-16 text-right font-mono">{step.p95_s == null ? '–' : formatSeconds(step.p95_s)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
