import { ArrowRight, FileSearch, MessageSquareText, Plus, Sparkles } from 'lucide-react';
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
  /** Without these the flow is read only. */
  selected?: number;
  onSelect?: (index: number) => void;
  onInsert?: (index: number, kind: FlowStep['kind']) => void;
}

/** The steps from the question to the answer, left to right. */
export function FlowCards({ flow, project, selected, onSelect, onInsert }: FlowCardsProps) {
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
          <li aria-hidden={onInsert ? undefined : true} className="grid shrink-0 place-items-center">
            {onInsert && flow.steps.length < FlowDraft.MOST_STEPS ? <Insert at={index} onInsert={onInsert} /> : <ArrowRight className="size-5 rotate-90 text-primary-500 lg:rotate-0" />}
          </li>
          <li className="min-w-0 lg:min-w-48 lg:flex-1">
            {onSelect ? (
              <button type="button" aria-pressed={selected === index} onClick={() => onSelect(index)} className={cn(CARD, 'w-full cursor-pointer text-left hover:border-primary-500', selected === index && 'border-primary-500')}>
                <StepBody step={step} project={project} />
              </button>
            ) : (
              <div className={CARD}>
                <StepBody step={step} project={project} />
              </div>
            )}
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
function Insert({ at, onInsert }: { at: number; onInsert: NonNullable<FlowCardsProps['onInsert']> }) {
  const [open, setOpen] = useState(false);
  const pick = (kind: FlowStep['kind']) => () => {
    setOpen(false);
    onInsert(at, kind);
  };
  if (!open) {
    return (
      <button type="button" aria-label={t('Add a step here')} title={t('Add a step here')} onClick={() => setOpen(true)} className="group grid size-9 cursor-pointer place-items-center rounded-full text-primary-500 hover:bg-raised">
        <ArrowRight aria-hidden className="size-5 rotate-90 group-hover:hidden lg:rotate-0" />
        <Plus aria-hidden className="hidden size-5 group-hover:block" />
      </button>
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
