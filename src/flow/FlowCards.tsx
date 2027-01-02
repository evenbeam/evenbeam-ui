import { Plus, Trash2 } from 'lucide-react';
import { Fragment, useState, type ReactNode } from 'react';
import type { FlowStep, SearchStep } from '../api/types';
import { ModelName } from '../agent/ModelPlace';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { NodePicture } from '../studio/NodePicture';
import { AddStepWindow } from './AddStepWindow';
import { useCorpusName } from './CorpusField';
import { FlowDraft } from './FlowDraft';
import { STEP_ART } from './stepArt';

interface FlowCardsProps {
  flow: FlowDraft;
  project: string;
  selected: number;
  /** A question goes through the steps now. */
  working?: boolean;
  /** The question in the try box, for the picture of the start. */
  question?: string;
  onSelect: (index: number) => void;
  onInsert: (index: number, kind: FlowStep['kind']) => void;
  onRemove: (index: number) => void;
}

const BLUE = '#60a5fa';
const AMBER = '#f59e0b';
const VIOLET = '#a78bfa';

/** The steps from the question to the answer, left to right, to choose and to add (canvas: Agent flow). ``FlowGraph`` draws them read only. */
export function FlowCards({ flow, project, selected, working = false, question, onSelect, onInsert, onRemove }: FlowCardsProps) {
  const [adding, setAdding] = useState<number | null>(null);
  const inputs = flow.inputs();
  return (
    <div className="overflow-x-auto border-b border-line bg-canvas/80 bg-[radial-gradient(var(--eb-line-strong)_1px,transparent_1px)] bg-size-[22px_22px] px-5 py-8 sm:px-8">
      <ol aria-label={t('Steps')} className="flex flex-col items-stretch lg:flex-row lg:items-center">
        <li className="min-w-0 lg:min-w-52 lg:flex-1">
          <div className={CARD}>
            <Kind colour={BLUE} text={t('Start')} />
            <span className="font-semibold text-strong">{t('Question')}</span>
            <span className="eb-art-in flex h-[34px] w-fit max-w-full items-center rounded bg-[#1e3a5f] px-2.5 font-mono text-[11px] font-semibold text-[#dbeafe]">
              <span className="truncate">{question || t('day 3, 20 calls?')}</span>
            </span>
            <Foot line={t('a row or a live question')} names={inputs.length ? inputs : ['question']} />
          </div>
        </li>
        {flow.steps.map((step, index) => (
          <Fragment key={index}>
            <li className="grid shrink-0 place-items-center">
              <Between working={working}>
                {flow.steps.length < FlowDraft.MOST_STEPS && (
                  <button
                    type="button"
                    aria-label={t('Add a step here')}
                    title={t('Add a step here')}
                    onClick={() => setAdding(index)}
                    className="relative grid size-8 cursor-pointer place-items-center rounded-full border border-dashed border-primary-500 bg-canvas text-link transition-transform hover:scale-110 hover:border-solid"
                  >
                    <Plus aria-hidden className="size-4" />
                  </button>
                )}
              </Between>
            </li>
            <li className="relative min-w-0 lg:min-w-52 lg:flex-1">
              {flow.steps.length > 1 && (
                <button
                  type="button"
                  title={t('Remove the step')}
                  aria-label={t('Remove the step {0}', step.name)}
                  onClick={() => onRemove(index)}
                  className="absolute top-2 right-2 z-10 grid size-8 cursor-pointer place-items-center rounded-lg text-ink-muted transition-colors hover:bg-raised hover:text-fail"
                >
                  <Trash2 aria-hidden className="size-4" />
                </button>
              )}
              <button
                type="button"
                onKeyDown={(event) => event.key === 'Delete' && flow.steps.length > 1 && onRemove(index)}
                aria-pressed={selected === index}
                onClick={() => onSelect(index)}
                className={cn(CARD, 'w-full cursor-pointer text-left hover:border-primary-500', working && 'eb-loop', selected === index && 'border-primary-500 shadow-[0_0_0_4px_rgb(245_158_11_/_.18)]')}
              >
                <Kind colour={step.kind === 'search' ? AMBER : VIOLET} text={step.kind === 'search' ? t('Search') : t('Model')} />
                <span className="truncate pr-8 font-semibold text-strong">{step.name}</span>
                <NodePicture type={STEP_ART[step.kind]} />
                <Foot line={step.kind === 'search' ? <SearchLine step={step} project={project} /> : step.model ? <ModelName name={step.model} project={project} /> : <span className="text-warn">{t('choose a model')}</span>} names={[step.name]} />
              </button>
            </li>
          </Fragment>
        ))}
      </ol>
      {adding !== null && <AddStepWindow after={adding === 0 ? t('the question') : flow.steps[adding - 1].name} onAdd={(kind) => onInsert(adding, kind)} onClose={() => setAdding(null)} />}
    </div>
  );
}

const CARD = 'eb-loop-host eb-art-play flex h-full flex-col gap-2 rounded-xl border border-line-strong bg-pop px-4 py-3 transition-[border-color,box-shadow]';

/** The line between two steps, with dots that go along it while a question is on its way. */
function Between({ working, children }: { working: boolean; children: ReactNode }) {
  const line = (
    <svg aria-hidden className="h-6 w-2 lg:h-2 lg:w-8">
      <path d="M0 4H32" className={cn('hidden lg:block', working && 'eb-beam')} stroke={AMBER} strokeWidth={4} strokeLinecap="round" strokeDasharray="1 15" />
      <path d="M4 0V24" className={cn('lg:hidden', working && 'eb-beam')} stroke={AMBER} strokeWidth={4} strokeLinecap="round" strokeDasharray="1 15" />
    </svg>
  );
  return (
    <span className="flex flex-col items-center lg:flex-row">
      {line}
      {children}
      {line}
    </span>
  );
}

function SearchLine({ step, project }: { step: SearchStep; project: string }) {
  const name = useCorpusName(step.corpus_ref, project);
  if (!step.corpus_ref) return <span className="text-warn">{t('choose the documents')}</span>;
  return <>{step.top_k === 1 ? t('{0}, 1 piece', name) : t('{0}, {1} pieces', name, step.top_k ?? 2)}</>;
}

function Kind({ colour, text }: { colour: string; text: string }) {
  return (
    <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-[.04em] uppercase" style={{ color: colour }}>
      <span aria-hidden className="size-[7px] rounded-full" style={{ background: colour }} /> {text}
    </span>
  );
}

function Foot({ line, names }: { line: ReactNode; names: string[] }) {
  return (
    <span className="mt-auto flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
      <span className="min-w-0">{line}</span>
      <span className="font-mono text-link">{names.map((name) => `{${name}}`).join(' ')}</span>
    </span>
  );
}
