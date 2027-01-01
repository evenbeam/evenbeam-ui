import { SpendButton } from '../spend/SpendButton';
import { CostNote } from '../spend/CostNote';
import { useWriteProject } from '../projects/ProjectContext';
import { ModelName } from '../agent/ModelPlace';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Play, Repeat, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAssetRows, useAssets, usePrompt, usePrompts, useSavePrompt } from '../api/queries';
import type { PromptRecord } from '../api/types';
import { Button, Card, CardHeader, EmptyState, ErrorState, Mono, SelectField, Spinner, Table, Td, Term, TextAreaField, TextField, Th, useToast } from '../components/ui';
import { formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import { rateWithInterval, score } from './format';
import { LABS } from './labApi';
import { LabBar } from './LabBar';
import { LabShell, type LabInfo } from './LabShell';
import { ModelSelect } from './ModelSelect';
import { LineDiff } from './LineDiff';
import type { LeaderboardRow, PromptRun } from './types';
import { AssetOptions } from '../data/AssetOptions';
import { t } from '../i18n';

const lab = LABS.prompt;

export const PROMPT_LAB: LabInfo = {
  title: t('Prompt lab'),
  description: t('Edits, versions and tests prompts. Run a prompt once or five times, compare two versions, and score versions on the golden set.'),
  node: 'prompt_evaluate',
  standalone: 'prompt',
  api: lab,
};

const CUSTOM = 'custom';
const leaderboardKey = ['lab', 'prompt', 'leaderboard'] as const;
/** What a new prompt starts with: the two fields that the lab fills. */
const EMPTY = '{context}\n\n{question}';
const MOST_QUESTIONS = 500;

export function PromptLab() {
  const saved = usePrompts();
  return (
    <LabShell info={PROMPT_LAB}>
      {saved.error ? (
        <ErrorState error={saved.error} />
      ) : saved.isPending ? (
        <Spinner />
      ) : (
        <>
          <Editor prompts={saved.data} />
          <DiffCard prompts={saved.data} />
          <Leaderboard />
        </>
      )}
    </LabShell>
  );
}

/** A saved prompt to start from. */
interface Option {
  key: string;
  label: string;
  template: string;
  /** The name in the leaderboard, e.g. "refund-answer@v3". */
  scoreName: string;
}

/** The first field of a template that the lab has no value for. */
function strangeField(template: string): string | null {
  const names = [...template.matchAll(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g)].map((match) => match[1]);
  return names.find((name) => name !== 'context' && name !== 'question') ?? null;
}

/** Which of the two fields the template uses and the reader left empty? */
function emptyField(template: string, values: { context: string; question: string }): boolean {
  const used = (['context', 'question'] as const).filter((name) => template.includes(`{${name}}`));
  return used.length === 0 || used.some((name) => !values[name].trim());
}

function Editor({ prompts }: { prompts: PromptRecord[] }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const list = usePrompts();
  const savePrompt = useSavePrompt();
  const options: Option[] = prompts.map((prompt) => ({
    key: String(prompt.id),
    label: t('{0} v{1}', prompt.name, prompt.latest.number),
    template: prompt.latest.template,
    scoreName: `${prompt.name}@v${prompt.latest.number}`,
  }));
  // A saved prompt with other fields cannot run here, so it is not the first choice.
  const [selected, setSelected] = useState(() => options.find((item) => strangeField(item.template) === null)?.key ?? CUSTOM);
  const [model, setModel] = useState('');
  const stored = options.find((item) => item.key === selected);
  const [template, setTemplate] = useState(stored?.template ?? EMPTY);
  const [name, setName] = useState('');
  const [context, setContext] = useState('');
  const [question, setQuestion] = useState('');
  const datasets = useAssets('dataset').data ?? [];
  const [datasetId, setDatasetId] = useState<number | null>(null);
  const dataset = datasets.find((item) => item.id === datasetId);
  const rows = useAssetRows(datasetId, dataset?.latest?.number ?? null).data?.rows as Record<string, unknown>[] | undefined;
  const questions = (rows ?? []).filter((row) => row.context && row.question).map((row) => ({ context: String(row.context), question: String(row.question) }));
  const storedTemplate = stored?.template;

  useEffect(() => {
    if (storedTemplate !== undefined) setTemplate(storedTemplate);
  }, [storedTemplate]);

  const edited = !stored || template !== stored.template;
  const strange = strangeField(template);
  const usesContext = template.includes('{context}');
  const empty = emptyField(template, { context, question });

  const saveToPrompts = () =>
    savePrompt.mutate(
      {
        name,
        text: { system: '', template, note: t('Saved from the Prompt lab') },
      },
      {
        onSuccess: async (version) => {
          const prompt = (await list.refetch()).data?.find((item) => item.name === name);
          if (prompt) setSelected(String(prompt.id));
          toast(version.created ? t('Saved as {0} v{1} in Prompts.', name, version.number) : t('Same text as {0} v{1}: no new version.', name, version.number));
        },
      },
    );
  const run = useMutation({
    mutationFn: (repeats: number) =>
      lab.post<PromptRun>('/run', {
        template,
        context,
        question,
        model: model || null,
        repeats,
      }),
  });
  const project = useWriteProject();
  const evaluate = useMutation({
    mutationFn: () =>
      lab.post('/evaluate', {
        prompt_version: edited ? CUSTOM : (stored?.scoreName ?? CUSTOM),
        custom_template: template,
        model: model || null,
        questions: questions.slice(0, MOST_QUESTIONS),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: leaderboardKey }),
  });

  const canTry = Boolean(template.trim() && strange === null && !empty);
  const result = run.data;
  return (
    <>
      <LabBar
        busy={run.isPending || evaluate.isPending}
        missing={!template.trim() ? t('The template is empty.') : strange ? t('This lab fills only {context} and {question}. The template also has {{0}}.', strange) : empty ? (usesContext ? t('Write a context and a question to try.') : t('Write a question to try.')) : null}
        result={
          result && {
            text: result.outputs.length === 1 ? t('ANSWERED') : result.identical === result.outputs.length ? t('STABLE') : t('NOT STABLE'),
            tone: result.identical === result.outputs.length ? 'good' : 'wait',
            line: result.outputs.length === 1 ? t('Run it 5 times to see if the answer stays the same.') : t('{0} of {1} answers are the same', result.identical, result.outputs.length),
          }
        }
        ready={edited ? t('Edited: runs use this text, not the stored version.') : t('Same text as {0}', stored?.label ?? '')}
      >
        <SpendButton project={project?.slug ?? ''} work={() => ({ lab: { lab: 'prompt', path: '/evaluate', body: { questions: questions.slice(0, MOST_QUESTIONS), model: model || null } } })} title={t('Score with a dataset')} onSpend={() => evaluate.mutate()} busy={evaluate.isPending} disabled={!questions.length || !template.trim() || strange !== null}>
          <Play aria-hidden className="size-4" /> {evaluate.isPending ? t('Scoring…') : t('Score with a dataset')}
        </SpendButton>
        <CostNote project={project?.slug ?? ''} work={canTry ? { lab: { lab: 'prompt', path: '/run', body: { template, context, question, model: model || null } } } : null} />
        <Button variant="primary" onClick={() => run.mutate(1)} busy={run.isPending && run.variables === 1} disabled={!canTry}>
          <Play aria-hidden className="size-4" /> {t('Run once')}
        </Button>
        <Button onClick={() => run.mutate(5)} busy={run.isPending && run.variables === 5} disabled={!canTry}>
          <Repeat aria-hidden className="size-4" /> {t('Run 5×')}
        </Button>
        <Term name="determinism">{t('determinism')}</Term>
      </LabBar>
      <div className="grid items-start gap-3.5 lg:grid-cols-2">
        <Card>
          <CardHeader title={t('Prompt under test')} />
          <div className="space-y-4 px-[18px] pb-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField label={t('Version')} value={selected} onChange={(event) => setSelected(event.target.value)}>
                {options.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.label}
                  </option>
                ))}
                <option value={CUSTOM}>{t('custom (unsaved)')}</option>
              </SelectField>
              <ModelSelect value={model} onChange={setModel} />
            </div>
            <TextAreaField
              label={t('Template')}
              rows={8}
              value={template}
              onChange={(event) => setTemplate(event.target.value)}
              hint={edited ? t('Edited: runs use this text, not the stored version.') : t('{question} is the question, {context} is a text to read. {context} is optional.')}
            />
            {savePrompt.error && <ErrorState error={savePrompt.error} />}
            {evaluate.error && <ErrorState error={evaluate.error} />}
            <div className="flex flex-wrap items-end gap-2">
              <div className="w-48">
                <TextField label={t('Save as prompt')} value={name} onChange={(event) => setName(event.target.value)} />
              </div>
              <Button onClick={saveToPrompts} busy={savePrompt.isPending} disabled={!edited || !template.trim() || !name.trim()}>
                <Save aria-hidden className="size-4" /> {t('Save to Prompts')}
              </Button>
            </div>
            <SelectField
              search
              label={t('Dataset for the score')}
              value={datasetId ?? ''}
              onChange={(event) => setDatasetId(Number(event.target.value) || null)}
              hint={rows && !questions.length ? t('No row has the fields context and question.') : rows ? t('{0} questions, each one with a judge model', Math.min(questions.length, MOST_QUESTIONS)) : t('Rows with the fields context and question.')}
            >
              <option value="">{t('Choose a dataset…')}</option>
              <AssetOptions assets={datasets} />
            </SelectField>
          </div>
        </Card>
        <Card>
          <CardHeader title={t('Sandbox')} />
          <div className="space-y-4 px-[18px] pb-4">
            <TextAreaField label={t('Context')} rows={3} value={context} onChange={(event) => setContext(event.target.value)} />
            <TextField label={t('Question')} value={question} onChange={(event) => setQuestion(event.target.value)} />
            {run.error && <ErrorState error={run.error} />}
            {run.data && (
              <div className="space-y-2 rounded-lg border border-line bg-well p-3">
                <p className="whitespace-pre-wrap text-sm text-ink">{run.data.outputs[0]}</p>
                <p className="flex flex-wrap gap-3 text-xs text-ink-muted">
                  <span className={cn(run.data.identical === run.data.outputs.length ? 'text-pass' : 'text-warn')}>
                    {run.data.identical} / {run.data.outputs.length} {t('identical')}
                  </span>
                  <span>p50 {formatSeconds(run.data.latency_p50_s)}</span>
                  <ModelName name={run.data.model} />
                </p>
              </div>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}

/** Two versions of one saved prompt, line by line. */
function DiffCard({ prompts }: { prompts: PromptRecord[] }) {
  const several = prompts.filter((prompt) => prompt.versions > 1);
  const [picked, setPicked] = useState<number | null>(null);
  const prompt = several.find((item) => item.id === picked) ?? several[0];
  const history = usePrompt(prompt?.id ?? null).data?.history ?? [];
  const numbers = history.map((version) => version.number).sort((a, b) => a - b);
  const [chosen, setChosen] = useState<{ base?: number; head?: number }>({});
  const base = chosen.base ?? numbers.at(-2);
  const head = chosen.head ?? numbers.at(-1);
  const text = (number: number | undefined) => history.find((version) => version.number === number)?.template;
  const [from, to] = [text(base), text(head)];
  if (!prompt) return null;
  return (
    <Card>
      <CardHeader
        title={t('Compare the versions of {0}', prompt.name)}
        actions={
          <div className="flex gap-2">
            {several.length > 1 && (
              <VersionPicker
                label={t('Prompt')}
                options={several.map((item) => [item.id, item.name])}
                value={prompt.id}
                onChange={(id) => {
                  setPicked(id);
                  setChosen({});
                }}
              />
            )}
            <VersionPicker label={t('Base')} options={numbers.map((number) => [number, `v${number}`])} value={base} onChange={(number) => setChosen({ ...chosen, base: number })} />
            <VersionPicker label={t('Head')} options={numbers.map((number) => [number, `v${number}`])} value={head} onChange={(number) => setChosen({ ...chosen, head: number })} />
          </div>
        }
      />
      {from === undefined || to === undefined ? (
        <Spinner />
      ) : base === head ? (
        <EmptyState title={t('Choose two different versions.')} />
      ) : (
        <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed">
          {LineDiff.of(from, to).map((line, index) => (
            <div key={index} className={cn(line.op === '+' && 'bg-pass-bg text-pass', line.op === '-' && 'bg-fail-bg text-fail')}>
              {line.op} {line.text}
            </div>
          ))}
        </pre>
      )}
    </Card>
  );
}

function VersionPicker({ label, options, value, onChange }: { label: string; options: [number, string][]; value: number | undefined; onChange: (value: number) => void }) {
  return (
    <select aria-label={label} value={value ?? ''} onChange={(event) => onChange(Number(event.target.value))} className="h-8 rounded-lg border border-line-strong bg-canvas px-2 text-sm">
      {options.map(([key, name]) => (
        <option key={key} value={key}>
          {name}
        </option>
      ))}
    </select>
  );
}

function Leaderboard() {
  const rows = useQuery({ queryKey: leaderboardKey, queryFn: () => lab.get<LeaderboardRow[]>('/leaderboard') });
  return (
    <Card>
      <CardHeader title={t('Leaderboard')} />
      {rows.error ? (
        <div className="p-4">
          <ErrorState error={rows.error} />
        </div>
      ) : !rows.data ? (
        <Spinner />
      ) : rows.data.length === 0 ? (
        <EmptyState title={t('No scores yet.')}>{t('Choose a dataset and score a prompt. Each version and model gets one row.')}</EmptyState>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>{t('Version')}</Th>
              <Th>{t('Model')}</Th>
              <Th>
                <Term name="faithfulness">{t('Faithfulness')}</Term>
              </Th>
              <Th>
                <Term name="hallucination">{t('Hallucination rate (experimental)')}</Term>
              </Th>
              <Th>
                <Term name="determinism">{t('Determinism')}</Term>
              </Th>
              <Th>
                <Term name="p95">p95</Term>
              </Th>
              <Th>
                <Term name="n">n</Term>
              </Th>
            </tr>
          </thead>
          <tbody>
            {rows.data.map((row) => (
              <tr key={`${row.prompt_version}-${row.model}`}>
                <Td>
                  <Mono>{row.prompt_version}</Mono>
                </Td>
                <Td>
                  <ModelName name={row.model} />
                </Td>
                <Td>{score(row.avg_faithfulness)}</Td>
                <Td>{rateWithInterval(row.avg_hallucination, row.hallucination_ci_lower, row.hallucination_ci_upper)}</Td>
                <Td>{rateWithInterval(row.determinism_rate, row.determinism_rate_ci_lower, row.determinism_rate_ci_upper)}</Td>
                <Td>{formatSeconds(row.latency_p95_seconds)}</Td>
                <Td>{row.n}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <p className="border-t border-line px-4 py-2 text-xs text-ink-muted">
        {t('Release decisions use the gate, not this table.')}
      </p>
    </Card>
  );
}
