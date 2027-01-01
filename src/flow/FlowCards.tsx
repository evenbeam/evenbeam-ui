import { ArrowRight, FileSearch, MessageSquareText, Plus, Sparkles, Trash2 } from 'lucide-react';
import { Fragment, useState } from 'react';
import type { FlowStep, SearchStep } from '../api/types';
import { useCorpusName } from './CorpusField';
import { ModelName } from '../agent/ModelPlace';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { FlowDraft } from './FlowDraft';

interface FlowCardsProps {
  flow: FlowDraft;
  project: string;
  selected: number;
  onSelect: (index: number) => void;
  onInsert: (index: number, kind: FlowStep['kind']) => void;
  onRemove: (index: number) => void;
}

/** The steps from the question to the answer, left to right, to choose and to add. ``FlowGraph`` draws them read only. */
export function FlowCards({ flow, project, selected, onSelect, onInsert, onRemove }: FlowCardsProps) {
  const inputs = flow.inputs();
  return (
    <ol aria-label={t('Steps')} className="flex flex-col items-stretch gap-2 lg:flex-row lg:items-center lg:overflow-x-auto lg:pb-1">
      <li className="min-w-0 lg:min-w-48 lg:flex-1">
        <div className={CARD}>
          <Kind icon={MessageSquareText} text={t('Start')} />
          <span className="font-semibold text-strong">{t('Question')}</span>
          <span className="text-[13px] text-ink-soft">{t('A row of the dataset or a question to the live address')}</span>
          <Output names={inputs.length ? inputs : ['question']} />
        </div>
      </li>
      {flow.steps.map((step, index) => (
        <Fragment key={index}>
          <li className="grid shrink-0 place-items-center">
            {flow.steps.length < FlowDraft.MOST_STEPS ? <Insert at={index} onInsert={onInsert} /> : <ArrowRight className="size-5 rotate-90 text-primary-500 lg:rotate-0" />}
          </li>
          <li className="relative min-w-0 lg:min-w-48 lg:flex-1">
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
            <button type="button" onKeyDown={(event) => event.key === 'Delete' && flow.steps.length > 1 && onRemove(index)} aria-pressed={selected === index} onClick={() => onSelect(index)} className={cn(CARD, 'w-full cursor-pointer text-left hover:border-primary-500', selected === index && 'border-primary-500')}>
              <StepBody step={step} project={project} />
            </button>
          </li>
        </Fragment>
      ))}
    </ol>
  );
}

const CARD = 'eb-enter flex h-full flex-col gap-1.5 rounded-2xl border border-line bg-surface px-4 py-3.5 transition-colors';

function StepBody({ step, project }: { step: FlowStep; project: string }) {
  return (
    <>
      <Kind icon={step.kind === 'search' ? FileSearch : Sparkles} text={step.kind === 'search' ? t('Document search') : t('Model')} />
      <span className="truncate font-semibold text-strong">{step.name}</span>
      <span className="text-[13px] text-ink-soft">
        {step.kind === 'search' ? <SearchLine step={step} project={project} /> : step.model ? <ModelName name={step.model} project={project} /> : <span className="text-warn">{t('choose a model')}</span>}
      </span>
      <Output names={[step.name]} />
    </>
  );
}

function SearchLine({ step, project }: { step: SearchStep; project: string }) {
  const name = useCorpusName(step.corpus_ref, project);
  if (!step.corpus_ref) return <span className="text-warn">{t('choose the documents')}</span>;
  return <>{t('{0} · chunk {1} · first {2} pieces', name, step.chunk_size ?? 300, step.top_k ?? 2)}</>;
}

function Kind({ icon: Icon, text }: { icon: typeof Sparkles; text: string }) {
  return (
    <span className="flex items-center gap-1.5 text-xs text-ink-muted">
      <Icon aria-hidden className="size-3.5" /> {text}
    </span>
  );
}

function Output({ names }: { names: string[] }) {
  return (
    <span className="mt-auto truncate text-xs text-ink-muted">
      {t('Output')} <span className="font-mono text-[13px] text-link">{names.map((name) => `{${name}}`).join(' ')}</span>
    </span>
  );
}

/** The arrow between two steps, and the way to put one there. */
function Insert({ at, onInsert }: { at: number; onInsert: FlowCardsProps['onInsert'] }) {
  const [open, setOpen] = useState(false);
  const pick = (kind: FlowStep['kind']) => () => {
    setOpen(false);
    onInsert(at, kind);
  };
  if (!open) {
    return (
      <span className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          title={t('Add a step here')}
          onClick={() => setOpen(true)}
          className="flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-primary-500 bg-surface px-3 text-[13px] font-semibold whitespace-nowrap text-link transition-colors hover:border-solid hover:bg-raised"
        >
          <Plus aria-hidden className="size-4" /> {t('Add step')}
        </button>
        <ArrowRight aria-hidden className="size-5 rotate-90 text-primary-500 lg:rotate-0" />
      </span>
    );
  }
  return (
    <span role="group" aria-label={t('Add a step here')} className="eb-pop flex flex-col gap-1 rounded-xl border border-line-strong bg-pop p-1.5" onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}>
      <button type="button" autoFocus onClick={pick('search')} className={CHOICE}>
        <FileSearch aria-hidden className="size-4" /> {t('Document search')}
      </button>
      <button type="button" onClick={pick('model')} className={CHOICE}>
        <Sparkles aria-hidden className="size-4" /> {t('Model')}
      </button>
      <button type="button" onClick={() => setOpen(false)} className={cn(CHOICE, 'text-ink-muted')}>
        {t('Cancel')}
      </button>
    </span>
  );
}

const CHOICE = 'flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-left text-[13px] whitespace-nowrap text-ink hover:bg-raised';
