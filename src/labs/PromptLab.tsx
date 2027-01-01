import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, History, Pencil, Play, Plus, Save } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ModelName } from '../agent/ModelPlace';
import { useAssetRows, useAssets, usePrompt, usePrompts, useSavePrompt } from '../api/queries';
import type { PromptRecord } from '../api/types';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Button, Card, CardHeader, EmptyState, ErrorState, LongWait, Modal, Mono, SelectField, Spinner, Table, Td, Term, TextAreaField, TextField, Th, useToast, WindowFoot } from '../components/ui';
import { AssetOptions } from '../data/AssetOptions';
import { t } from '../i18n';
import { formatPercent, formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import { useWriteProject } from '../projects/ProjectContext';
import { SpendButton } from '../spend/SpendButton';
import { rateWithInterval, score } from './format';
import { LABS } from './labApi';
import { LabShell, LabSides, type LabInfo } from './LabShell';
import { ModelSelect } from './ModelSelect';
import { PromptRanking, type Scored } from './PromptRanking';
import type { LeaderboardRow, PromptScore } from './types';

const lab = LABS.prompt;

export const PROMPT_LAB: LabInfo = {
  title: t('Prompts lab'),
  description: t('Which prompt answers better?'),
  node: 'prompt_evaluate',
  standalone: 'prompt',
  api: lab,
};

const CUSTOM = 'custom';
const leaderboardKey = ['lab', 'prompt', 'leaderboard'] as const;
const MOST_QUESTIONS = 500;
/** So many prompts are in the list before the search. */
const SHOWN = 4;

/** A prompt that can take part: a saved version, or the own text. */
interface Entry {
  key: string;
  label: string;
  template: string;
}

const asked = (count: number) => (count === 1 ? t('1 question') : t('{0} questions', count));

/** The first field of a template that the lab has no value for. */
function strangeField(template: string): string | null {
  const names = [...template.matchAll(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g)].map((match) => match[1]);
  return names.find((name) => name !== 'context' && name !== 'question') ?? null;
}

export function PromptLab() {
  const saved = usePrompts();
  return saved.data ? <Scores prompts={saved.data} /> : <LabShell info={PROMPT_LAB}>{saved.error ? <ErrorState error={saved.error} /> : <Spinner />}</LabShell>;
}

function Scores({ prompts }: { prompts: PromptRecord[] }) {
  const queryClient = useQueryClient();
  const project = useWriteProject();
  const [own, setOwn] = useState('');
  // Older versions that the user took into the comparison.
  const [older, setOlder] = useState<Entry[]>([]);
  const entries: Entry[] = [
    ...prompts.map((prompt) => ({ key: `${prompt.name}@v${prompt.latest.number}`, label: `${prompt.name}@${prompt.latest.number}`, template: prompt.latest.template })),
    ...older,
    ...(own.trim() ? [{ key: CUSTOM, label: t('My text, not saved'), template: own }] : []),
  ];
  const [picked, setPicked] = useState<string[]>([]);
  const [model, setModel] = useState('');
  const [datasetId, setDatasetId] = useState<number | null>(null);
  const [dialog, setDialog] = useState<'text' | 'save' | 'earlier' | 'add' | null>(null);
  const [now, setNow] = useState(0);
  const datasets = useAssets('dataset').data ?? [];
  const dataset = datasets.find((item) => item.id === datasetId);
  const rows = useAssetRows(datasetId, dataset?.latest?.number ?? null).data?.rows as Record<string, unknown>[] | undefined;
  const questions = (rows ?? []).filter((row) => row.context && row.question).map((row) => ({ context: String(row.context), question: String(row.question) })).slice(0, MOST_QUESTIONS);
  const chosen = entries.filter((entry) => picked.includes(entry.key));
  const evaluate = useMutation({
    mutationFn: async (): Promise<Scored[]> => {
      const done: Scored[] = [];
      for (const [index, { key, label, template }] of chosen.entries()) {
        setNow(index + 1);
        const answer = await lab.post<{ results: PromptScore }>('/evaluate', { prompt_version: key, custom_template: template, model: model || null, questions });
        done.push({ key, label, rate: answer.results.avg_faithfulness, p95: answer.results.latency_p95_seconds, answers: answer.results.answers ?? [] });
      }
      return done;
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: leaderboardKey }),
  });
  const turn = (key: string) => setPicked(picked.includes(key) ? picked.filter((item) => item !== key) : [...picked, key]);
  const missing = chosen.length === 0 ? t('choose a prompt') : !datasetId ? t('choose a dataset') : questions.length === 0 ? t('no row has a context and a question') : null;
  // The chosen ones stay in the short list.
  const listed = entries.filter((entry, index) => index < SHOWN || older.includes(entry) || picked.includes(entry.key) || entry.key === CUSTOM);
  const best = evaluate.data && [...evaluate.data].sort((a, b) => b.rate - a.rate)[0];
  const bestPrompt = prompts.find((prompt) => `${prompt.name}@v${prompt.latest.number}` === best?.key);
  return (
    <LabShell
      info={PROMPT_LAB}
      missing={missing}
      actions={
        <SpendButton
          project={project?.slug ?? ''}
          work={() => ({ lab: { lab: 'prompt', path: '/evaluate', body: { questions: chosen.flatMap(() => questions), model: model || null } } })}
          title={t('Score the prompts')}
          variant="primary"
          onSpend={() => evaluate.mutate()}
          busy={evaluate.isPending}
          disabled={missing !== null}
        >
          <Play aria-hidden className="size-4" /> {chosen.length === 0 ? t('Score the prompts') : chosen.length === 1 ? t('Score 1 prompt') : t('Score {0} prompts', chosen.length)}
        </SpendButton>
      }
    >
      <LabSides
        wide="right"
        left={
          <Card>
            <CardHeader title={t('Setup')} />
            <div className="flex flex-col gap-3.5 px-[18px] pb-[18px]">
              {listed.map((entry) => (
                <PromptChoice key={entry.key} entry={entry} on={picked.includes(entry.key)} onTurn={() => turn(entry.key)} />
              ))}
              <span className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => setDialog('add')}>
                  <Plus aria-hidden className="size-4" /> {t('Add a prompt')}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setDialog('text')}>
                  <Pencil aria-hidden className="size-3.5" /> {own ? t('Change my text') : t('Write a text')}
                </Button>
              </span>
              <div className="grid gap-4 sm:grid-cols-2">
                <ModelSelect value={model} onChange={setModel} />
                <SelectField
                  search
                  label={t('Dataset')}
                  value={datasetId ?? ''}
                  onChange={(event) => setDatasetId(Number(event.target.value) || null)}
                  hint={rows && !questions.length ? t('No row has the fields context and question.') : rows ? (questions.length === 1 ? t('1 question, with a judge model') : t('{0} questions, each one with a judge model', questions.length)) : t('Rows with the fields context and question.')}
                >
                  <option value="">{t('Choose a dataset…')}</option>
                  <AssetOptions assets={datasets} />
                </SelectField>
              </div>
            </div>
          </Card>
        }
        right={
          <>
            {evaluate.error && <ErrorState error={evaluate.error} />}
            <Card className="overflow-hidden">
              <CardHeader
                title={t('Ranking')}
                note={evaluate.data && asked(evaluate.data[0]?.answers.length || questions.length)}
                actions={
                  <span className="flex items-center gap-2">
                    <Button size="sm" variant="ghost" onClick={() => setDialog('earlier')}>
                      <History aria-hidden className="size-3.5" /> {t('Earlier scores')}
                    </Button>
                    {bestPrompt ? (
                      <Link to={`/prompts/${bestPrompt.id}`} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, BUTTON_VARIANTS.secondary)}>
                        <ArrowRight aria-hidden className="size-4" /> {t('Open the best prompt')}
                      </Link>
                    ) : (
                      best && (
                        <Button size="sm" onClick={() => setDialog('save')}>
                          <Save aria-hidden className="size-4" /> {t('Save my text')}
                        </Button>
                      )
                    )}
                  </span>
                }
              />
              {evaluate.isPending ? (
                <>
                  <p className="px-[18px] text-[13px] text-ink-muted">{t('prompt {0} of {1}', now, chosen.length)}</p>
                  <LongWait />
                </>
              ) : evaluate.data ? (
                <PromptRanking scored={evaluate.data} questions={questions.length} />
              ) : (
                <EmptyState title={t('No scores yet.')}>{t('Each prompt answers the same questions, and a judge scores the answers.')}</EmptyState>
              )}
            </Card>
          </>
        }
      />
      {evaluate.data && evaluate.data.length > 1 && <ChangedQuestions scored={evaluate.data} />}
      {dialog === 'text' && (
        <OwnText
          text={own}
          onSave={(text) => {
            setOwn(text);
            setPicked((keys) => (text.trim() ? [...new Set([...keys, CUSTOM])] : keys.filter((key) => key !== CUSTOM)));
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'save' && <SaveText text={own} onClose={() => setDialog(null)} />}
      {dialog === 'earlier' && (
        <Modal title={t('Earlier scores')} note={t('A release uses the gate, not this table.')} onClose={() => setDialog(null)}>
          <Leaderboard />
        </Modal>
      )}
      {dialog === 'add' && (
        <AddPrompt
          prompts={prompts}
          taken={entries.map((entry) => entry.key)}
          onAdd={(entry) => {
            if (!entries.some((item) => item.key === entry.key)) setOlder([...older, entry]);
            setPicked([...new Set([...picked, entry.key])]);
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </LabShell>
  );
}

function PromptChoice({ entry, on, onTurn }: { entry: Entry; on: boolean; onTurn: () => void }) {
  const strange = strangeField(entry.template);
  return (
    <label className={cn('flex items-start gap-3 rounded-xl border px-4 py-3', on ? 'border-primary-500' : 'border-line-strong', strange ? 'opacity-60' : 'cursor-pointer')}>
      <input type="checkbox" aria-label={entry.label} checked={on} disabled={strange !== null} onChange={onTurn} className="mt-1 size-4 shrink-0 accent-primary-500" />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm font-semibold break-words text-strong">{entry.label}</span>
        <span className="truncate text-xs text-ink-muted">{strange ? t('This lab cannot fill the field {{0}}.', strange) : entry.template}</span>
      </span>
    </label>
  );
}

/** Any version of any prompt: the newest one is not always the best one. */
function AddPrompt({ prompts, taken, onAdd, onClose }: { prompts: PromptRecord[]; taken: string[]; onAdd: (entry: Entry) => void; onClose: () => void }) {
  const [id, setId] = useState(prompts.find((prompt) => prompt.versions > 1)?.id ?? prompts[0]?.id ?? null);
  const detail = usePrompt(id);
  return (
    <Modal size="md" title={t('Add a prompt')} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <SelectField search label={t('Prompt')} value={id ?? ''} onChange={(event) => setId(Number(event.target.value))}>
          {prompts.map((prompt) => (
            <option key={prompt.id} value={prompt.id}>
              {prompt.name}
            </option>
          ))}
        </SelectField>
        {detail.error ? (
          <ErrorState error={detail.error} />
        ) : !detail.data ? (
          id !== null && <Spinner />
        ) : (
          <ul className="flex max-h-[45vh] flex-col gap-2 overflow-y-auto">
            {detail.data.history.map((version) => {
              const entry = { key: `${detail.data.name}@v${version.number}`, label: `${detail.data.name}@${version.number}`, template: version.template };
              const strange = strangeField(version.template);
              return (
                <li key={version.number} className="flex items-center gap-3 rounded-xl border border-line-strong px-4 py-2.5">
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-sm font-semibold text-strong">{t('Version {0}', version.number)}</span>
                    <span className="truncate text-xs text-ink-muted">{strange ? t('This lab cannot fill the field {{0}}.', strange) : version.note || version.template}</span>
                  </span>
                  <Button size="sm" disabled={strange !== null} aria-label={t('Add version {0}', version.number)} onClick={() => onAdd(entry)}>
                    {taken.includes(entry.key) ? t('Choose') : t('Add')}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Modal>
  );
}

const FIRST_ROWS = 6;

/** The questions where the prompts do not agree, one column for each prompt. */
function ChangedQuestions({ scored }: { scored: Scored[] }) {
  const [all, setAll] = useState(false);
  const total = scored[0].answers.length;
  const changed = scored[0].answers.flatMap(({ question }, index) => {
    const answers = scored.map((prompt) => prompt.answers[index]);
    return new Set(answers.map((answer) => answer?.hallucinates)).size > 1 ? [{ question, answers }] : [];
  });
  if (total === 0) return null;
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('Questions that changed')} note={t('{0} of {1}', changed.length, total)} />
      {changed.length === 0 ? (
        <EmptyState title={t('The prompts agree on each question.')} />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>{t('Question')}</Th>
              {scored.map((prompt) => (
                <Th key={prompt.key}>{prompt.label}</Th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(all ? changed : changed.slice(0, FIRST_ROWS)).map(({ question, answers }, index) => (
              <tr key={index}>
                <Td className="max-w-md">
                  <span className="line-clamp-2">{question}</span>
                </Td>
                {answers.map((answer, column) => (
                  <Td key={column} className={cn('max-w-64', answer?.hallucinates && 'text-fail')}>
                    <span className="line-clamp-2" title={answer?.response}>
                      {answer?.response}
                    </span>
                  </Td>
                ))}
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {!all && changed.length > FIRST_ROWS && (
        <div className="border-t border-line px-[18px] py-3">
          <Button size="sm" onClick={() => setAll(true)}>
            {t('Show all {0}', changed.length)}
          </Button>
        </div>
      )}
    </Card>
  );
}

function OwnText({ text, onSave, onClose }: { text: string; onSave: (text: string) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(text || '{question}');
  const strange = strangeField(draft);
  return (
    <Modal size="md" title={t('My text')} note={t('{question} is the question, {context} is a text to read.')} onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          onSave(draft);
        }}
      >
        <TextAreaField label={t('Template')} rows={9} value={draft} onChange={(event) => setDraft(event.target.value)} error={strange ? t('This lab cannot fill the field {{0}}.', strange) : undefined} />
        <WindowFoot onCancel={onClose}>
          <Button type="submit" variant="primary" disabled={strange !== null}>
            {t('Use this text')}
          </Button>
        </WindowFoot>
      </form>
    </Modal>
  );
}

function SaveText({ text, onClose }: { text: string; onClose: () => void }) {
  const toast = useToast();
  const save = useSavePrompt();
  const [name, setName] = useState('');
  return (
    <Modal size="md" title={t('Save my text')} note={t('It becomes a prompt of the project.')} onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(
            { name: name.trim(), text: { system: '', template: text, note: t('Saved from the Prompt lab') } },
            {
              onSuccess: (version) => {
                toast(t('{0} v{1} saved.', name.trim(), version.number), 'success');
                onClose();
              },
            },
          );
        }}
      >
        <TextField label={t('Name')} required autoFocus value={name} onChange={(event) => setName(event.target.value)} error={save.error?.message} />
        <WindowFoot onCancel={onClose}>
          <Button type="submit" variant="primary" busy={save.isPending} disabled={!name.trim()}>
            {t('Save')}
          </Button>
        </WindowFoot>
      </form>
    </Modal>
  );
}

/** What the lab measured before, one line for each version and model. */
function Leaderboard() {
  const rows = useQuery({ queryKey: leaderboardKey, queryFn: () => lab.get<LeaderboardRow[]>('/leaderboard') });
  if (rows.error) return <ErrorState error={rows.error} />;
  if (!rows.data) return <Spinner />;
  if (rows.data.length === 0) return <EmptyState title={t('No scores yet.')} />;
  return (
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
  );
}
