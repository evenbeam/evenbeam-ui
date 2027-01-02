import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { useRef } from 'react';
import type { ModelStep, SearchStep } from '../api/types';
import { Button, Card, CardHeader, TextAreaField, TextField } from '../components/ui';
import { t } from '../i18n';
import { ModelSelect } from '../labs/ModelSelect';
import { CorpusField } from './CorpusField';
import { FlowDraft } from './FlowDraft';

interface StepPanelProps {
  flow: FlowDraft;
  index: number;
  project: string;
  onChange: (flow: FlowDraft, selected: number) => void;
}

/** The settings of the chosen step. */
export function StepPanel({ flow, index, project, onChange }: StepPanelProps) {
  const step = flow.steps[index];
  const change = (part: Partial<SearchStep> | Partial<ModelStep>) => onChange(flow.change(index, part), index);
  const only = flow.steps.length === 1;
  return (
    <Card aria-label={t('Settings of {0}', step.name)}>
      <CardHeader
        title={step.name}
        note={t('step {0} of {1}', index + 2, flow.steps.length + 1)}
        actions={
          <span className="flex gap-1">
            <Button size="sm" variant="ghost" aria-label={t('Move left')} disabled={index === 0} onClick={() => onChange(flow.move(index, -1), index - 1)}>
              <ChevronLeft aria-hidden className="size-4" />
            </Button>
            <Button size="sm" variant="ghost" aria-label={t('Move right')} disabled={index === flow.steps.length - 1} onClick={() => onChange(flow.move(index, 1), index + 1)}>
              <ChevronRight aria-hidden className="size-4" />
            </Button>
            <Button size="sm" variant="ghost" disabled={only} title={only ? t('An agent needs one step.') : undefined} onClick={() => onChange(flow.remove(index), Math.max(0, index - 1))}>
              <Trash2 aria-hidden className="size-4" /> {t('Delete the step')}
            </Button>
          </span>
        }
      />
      <div className="flex flex-col gap-4 border-t border-line p-[18px]">
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <TextField label={t('Name of the step')} value={step.name} maxLength={40} onChange={(event) => change({ name: event.target.value.replaceAll(/[\s-]/g, '_') })} />
          {step.kind === 'search' ? <CorpusField project={project} value={step.corpus_ref} onChange={(corpus_ref) => change({ corpus_ref })} /> : <ModelSelect empty={t('Choose…')} value={step.model} onChange={(model) => change({ model })} />}
        </div>
        {step.kind === 'search' ? <SearchFields step={step} offers={flow.offers(index)} onChange={change} /> : <ModelFields step={step} offers={flow.offers(index)} onChange={change} />}
      </div>
    </Card>
  );
}

function ModelFields({ step, offers, onChange }: { step: ModelStep; offers: string[]; onChange: (part: Partial<ModelStep>) => void }) {
  return (
    <>
      <LinkedText label={t('Prompt')} rows={8} value={step.template} offers={offers} onChange={(template) => onChange({ template })} />
      <details className="text-sm">
        <summary className="cursor-pointer text-ink-muted hover:text-ink">{t('More settings')}</summary>
        <div className="mt-3 flex flex-col gap-4">
          <TextAreaField label={t('System prompt')} rows={3} value={step.system ?? ''} onChange={(event) => onChange({ system: event.target.value })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label={t('Temperature')} type="number" min={0} max={2} step="0.1" value={step.temperature ?? 0} onChange={(event) => onChange({ temperature: Number(event.target.value) })} />
            <TextField label={t('Longest answer in tokens')} type="number" min={1} max={32768} value={step.max_tokens ?? 512} onChange={(event) => onChange({ max_tokens: Number(event.target.value) })} />
          </div>
        </div>
      </details>
    </>
  );
}

function SearchFields({ step, offers, onChange }: { step: SearchStep; offers: string[]; onChange: (part: Partial<SearchStep>) => void }) {
  return (
    <>
      <LinkedText label={t('What to search')} rows={2} value={step.query ?? ''} offers={offers} onChange={(query) => onChange({ query })} />
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField label={t('Chunk size')} type="number" min={50} max={4000} value={step.chunk_size ?? 300} onChange={(event) => onChange({ chunk_size: Number(event.target.value) })} />
        <TextField label={t('Chunk overlap')} type="number" min={0} max={1000} value={step.chunk_overlap ?? 30} onChange={(event) => onChange({ chunk_overlap: Number(event.target.value) })} />
        <TextField label={t('Pieces')} type="number" min={1} max={20} value={step.top_k ?? 2} onChange={(event) => onChange({ top_k: Number(event.target.value) })} />
      </div>
    </>
  );
}

/** A text with the outputs that it can use. A click puts one at the cursor. */
function LinkedText({ label, rows, value, offers, onChange }: { label: string; rows: number; value: string; offers: string[]; onChange: (text: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const put = (name: string) => {
    const area = box.current?.querySelector('textarea');
    const at = area?.selectionStart ?? value.length;
    const end = area?.selectionEnd ?? at;
    onChange(`${value.slice(0, at)}{${name}}${value.slice(end)}`);
    area?.focus();
  };
  return (
    <div ref={box}>
      <TextAreaField label={label} rows={rows} value={value} onChange={(event) => onChange(event.target.value)} />
      <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
        {t('Put in')}
        {offers.map((name) => (
          <button key={name} type="button" onClick={() => put(name)} className="min-h-7 cursor-pointer rounded-lg border border-line-strong px-2.5 font-mono text-link hover:bg-raised">
            {`{${name}}`}
          </button>
        ))}
      </p>
    </div>
  );
}
