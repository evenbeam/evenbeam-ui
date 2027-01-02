import { CostNote } from '../spend/CostNote';
import { Play } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button, ErrorState, Mono, TextAreaField } from '../components/ui';
import { useTryFlow } from '../flow/api';
import { FlowDraft } from '../flow/FlowDraft';
import { t } from '../i18n';
import { ModelSelect } from '../labs/ModelSelect';
import { formatSeconds } from '../lib/format';

/** Sends one question through a prompt that is not saved yet. */
export function PromptTry({ project, system, template }: { project: string; system: string; template: string }) {
  const [model, setModel] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const trial = useTryFlow(project);
  const names = useMemo(() => FlowDraft.fields(template), [template]);
  const flow = new FlowDraft([{ ...FlowDraft.model('answer', model, template), system }]);
  const answer = trial.data;
  return (
    <>
      <ModelSelect value={model} onChange={setModel} empty={t('choose a model')} />
      {names.map((name) => (
        <TextAreaField key={name} label={name === 'question' ? t('Question') : name} rows={2} value={fields[name] ?? ''} onChange={(event) => setFields({ ...fields, [name]: event.target.value })} />
      ))}
      {names.length === 0 && <p className="text-sm text-warn">{t('The template has no field, so the model never sees the question. Put {question} in it.')}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <Button busy={trial.isPending} disabled={!model || names.length === 0 || names.some((name) => !fields[name]?.trim())} onClick={() => trial.mutate({ flow, fields })}>
          <Play aria-hidden className="size-4" /> {t('Ask the model')}
        </Button>
        <CostNote project={project} work={model && names.length > 0 && names.every((name) => fields[name]?.trim()) ? { questions: [{ model, text: [system, template, ...Object.values(fields)].join(' ') }] } : null} />
      </div>
      {trial.error && <ErrorState error={trial.error} />}
      {answer && !trial.isPending && (
        <div role="status" className="eb-enter flex flex-col gap-2 rounded-xl bg-well p-4">
          <span className="text-xs text-ink-muted">
            {t('Answer')} · {formatSeconds(answer.latency_s)} · {Boolean(answer.load_s) && `${t('+ {0} model load', formatSeconds(answer.load_s!))} · `}<Mono className="text-xs">{trial.variables?.flow.last.kind === 'model' && trial.variables.flow.last.model}</Mono>
          </span>
          <span className="text-sm [overflow-wrap:anywhere] whitespace-pre-wrap text-ink">{answer.error ?? answer.output}</span>
        </div>
      )}
    </>
  );
}
