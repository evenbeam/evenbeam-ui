import { CostNote } from '../spend/CostNote';
import { TokensLeft } from '../projects/TokensLeft';
import { Pencil, Play, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ModelPlace } from '../agent/ModelPlace';
import { askModel, useOllama, useSetOllama } from '../api/platform';
import { useModels } from '../api/queries';
import type { ModelList, OllamaReport, TrialAnswer } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, EmptyState, ErrorState, LongWait, Modal, PageHeader, SearchBox, SelectInput, StateBar, TextAreaField, TextField, WindowFoot } from '../components/ui';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import { useWritableProjects } from '../projects/ProjectContext';

const MOST = 4;
// An example to start with; the user writes over it.
const EXAMPLE = 'A customer cancels on day 10 after 200 API calls. Do they get the money back?';
const EXAMPLE_SYSTEM = 'You answer for a shop. Refund: at most 14 days and at most 500 calls. Answer in one or two sentences.';

type Result = TrialAnswer | { model: string; error: string };

/** One question to up to four models, one after the other: which one is good for this chat? (canvas: Try) */
export function TryModelsPage() {
  const admin = useAccess()?.canAdmin('platform.admin') ?? false;
  const projects = useWritableProjects('run.create');
  const [chosenProject, setProject] = useState('');
  const project = projects.some((item) => item.slug === chosenProject) ? chosenProject : (projects[0]?.slug ?? '');
  const models = useModels(project || undefined);
  const [question, setQuestion] = useState(EXAMPLE);
  const [system, setSystem] = useState(EXAMPLE_SYSTEM);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [dialog, setDialog] = useState<'models' | 'system' | null>(null);
  const [results, setResults] = useState<Record<string, Result>>({});
  const [asking, setAsking] = useState<string | null>(null);
  const names = models.data?.models ?? [];
  // The first visit starts with two models, so that there is something to compare.
  const chosen = (picked ?? names.slice(0, 2)).filter((name) => names.includes(name));
  const answered = chosen.length > 0 && chosen.every((name) => results[name]) && asking === null;

  const change = (update: () => void) => {
    update();
    setResults({});
  };
  const ask = async () => {
    setResults({});
    for (const model of chosen) {
      setAsking(model);
      const result: Result = await askModel(project, { model, question: question.trim(), system: system.trim(), temperature: 0, max_tokens: 1024 }).catch((error: Error) => ({
        model,
        error: error.message,
      }));
      setResults((now) => ({ ...now, [model]: result }));
    }
    setAsking(null);
  };
  const ready = chosen.length > 0 && question.trim() !== '' && project !== '' && asking === null;
  return (
    <Page>
      <PageHeader title={t('Try models')} />
      {admin && names.length === 0 && !models.isPending && <OllamaBar />}
      {models.error && <ErrorState error={models.error} />}
      {names.length === 0 && !models.isPending && !models.error ? (
        <Card>
          <EmptyState title={t('No model answers.')}>
            {t('Connect an Ollama or a provider first.')}{' '}
            {admin && (
              <Link to="/providers" className="text-link hover:underline">
                {t('Open Providers')}
              </Link>
            )}
          </EmptyState>
        </Card>
      ) : (
        <Card className="flex flex-col gap-3.5 px-[18px] py-4">
          <TextAreaField label={t('Question')} rows={2} value={question} maxLength={20000} onChange={(event) => change(() => setQuestion(event.target.value))} className="min-h-16 font-sans text-sm" />
          <div className="flex flex-wrap items-center gap-2">
            {chosen.map((name) => (
              <button
                key={name}
                type="button"
                disabled={asking !== null}
                aria-label={t('Leave out {0}', name)}
                onClick={() => change(() => setPicked(chosen.filter((item) => item !== name)))}
                className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-line-strong px-2.5 text-[13px] text-ink hover:border-primary-500 disabled:opacity-60"
              >
                {name} <X aria-hidden className="size-3.5 text-ink-muted" />
              </button>
            ))}
            {chosen.length < MOST && (
              <Button size="sm" variant="ghost" disabled={asking !== null} onClick={() => setDialog('models')}>
                <Plus aria-hidden className="size-4" /> {t('Add a model')}
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => setDialog('system')}>
              <Pencil aria-hidden className="size-3.5" /> {t('Instructions')}
            </Button>
            {projects.length > 1 && (
              <span className="w-48">
              <SelectInput label={t('Project')} value={project} onChange={(event) => setProject(event.target.value)}>
                {projects.map((item) => (
                  <option key={item.slug} value={item.slug}>
                    {item.name}
                  </option>
                ))}
              </SelectInput>
              </span>
            )}
            <span className="flex-1" />
            <TokensLeft project={project} />
            <CostNote project={project} work={ready ? { questions: chosen.map((model) => ({ model, text: system + question, max_tokens: 1024 })) } : null} />
            <Button variant="primary" disabled={!ready} busy={asking !== null} onClick={() => void ask()}>
              <Play aria-hidden className="size-4" /> {answered ? t('Ask again') : t('Ask')}
            </Button>
          </div>
        </Card>
      )}
      {chosen.length > 0 && (
        <div className={cn('grid items-stretch gap-3.5', chosen.length > 1 && 'md:grid-cols-2', chosen.length === 3 && 'xl:grid-cols-3', chosen.length === 4 && '2xl:grid-cols-4')}>
          {chosen.map((model) => (
            <Answer
              key={model}
              model={model}
              place={models.data?.details?.find((item) => item.name === model)}
              result={results[model]}
              asking={asking === model}
              to={`/agents?model=${encodeURIComponent(model)}${system.trim() ? `&system=${encodeURIComponent(system.trim())}` : ''}`}
            />
          ))}
        </div>
      )}
      {dialog === 'models' && (
        <ModelsWindow
          names={names}
          places={models.data?.details ?? []}
          chosen={chosen}
          onChange={(next) => change(() => setPicked(next))}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'system' && (
        <Modal size="md" title={t('Instructions')} note={t('Every model gets them before the question.')} onClose={() => setDialog(null)}>
          <div className="flex flex-col gap-4">
            <TextAreaField label={t('Instructions for the model (optional)')} rows={6} value={system} maxLength={20000} onChange={(event) => change(() => setSystem(event.target.value))} className="font-sans text-sm" />
            <WindowFoot left={<span />}>
              <Button variant="primary" onClick={() => setDialog(null)}>
                {t('Done')}
              </Button>
            </WindowFoot>
          </div>
        </Modal>
      )}
    </Page>
  );
}

/** The models that can answer, up to four. */
function ModelsWindow({ names, places, chosen, onChange, onClose }: { names: string[]; places: NonNullable<ModelList['details']>; chosen: string[]; onChange: (chosen: string[]) => void; onClose: () => void }) {
  const [search, setSearch] = useState('');
  const found = names.filter((name) => name.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <Modal size="md" title={t('Models')} note={t('up to {0}', MOST)} onClose={onClose}>
      <div className="flex flex-col gap-4">
        {names.length > 8 && <SearchBox label={t('Find a model')} value={search} onChange={setSearch} />}
        <ul className="flex max-h-[50vh] flex-col gap-2 overflow-y-auto">
          {found.map((name) => {
            const on = chosen.includes(name);
            return (
              <li key={name}>
                <label className={cn('flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-2.5', on ? 'border-primary-500' : 'border-line-strong')}>
                  <input
                    type="checkbox"
                    aria-label={name}
                    checked={on}
                    disabled={!on && chosen.length >= MOST}
                    onChange={() => onChange(on ? chosen.filter((item) => item !== name) : [...chosen, name])}
                    className="size-4 accent-primary-500"
                  />
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-strong">{name}</span>
                  <ModelPlace place={places.find((item) => item.name === name)} />
                </label>
              </li>
            );
          })}
        </ul>
        <WindowFoot left={<span />}>
          <Button variant="primary" onClick={onClose}>
            {t('Done')}
          </Button>
        </WindowFoot>
      </div>
    </Modal>
  );
}

function Answer({ model, place, result, asking, to }: { model: string; place: NonNullable<ModelList['details']>[number] | undefined; result: Result | undefined; asking: boolean; to: string }) {
  const failed = result && 'error' in result;
  const tokens = result && !failed ? (result.prompt_tokens ?? 0) + (result.completion_tokens ?? 0) : 0;
  return (
    <Card aria-label={model} className="eb-enter flex flex-col">
      <div className="flex items-center gap-3 px-[18px] pt-3.5">
        <span className="min-w-0 flex-1 truncate font-semibold text-strong">{model}</span>
        <ModelPlace place={place} />
        {result && !failed && (
          <Link to={to} className="shrink-0 text-[13px] text-link hover:underline">
            {t('Use in an agent')}
          </Link>
        )}
      </div>
      {asking ? (
        <LongWait />
      ) : failed ? (
        <p role="alert" className="flex-1 px-[18px] py-3.5 text-[13px] text-fail">
          {result.error}
        </p>
      ) : (
        <p className={cn('flex-1 px-[18px] py-3.5 text-sm break-words whitespace-pre-wrap', result ? 'text-ink' : 'text-ink-muted')}>{result ? result.output || t('(an empty answer)') : t('waits for the question')}</p>
      )}
      {result && !failed && (
        <p className="flex flex-wrap gap-x-4 border-t border-line px-[18px] py-2.5 text-xs text-ink-muted tabular-nums">
          <b className="font-semibold text-ink">{formatSeconds(result.latency_s)}</b>
          {result.load_s ? <span>{t('+ {0} model load', formatSeconds(result.load_s))}</span> : null}
          {tokens > 0 && <span>{t('{0} tokens', tokens.toLocaleString())}</span>}
          {result.tokens_per_s ? <span>{t('{0} tok/s', Math.round(result.tokens_per_s))}</span> : null}
        </p>
      )}
    </Card>
  );
}

/** An Ollama that the user already has: use it with one click, nothing to restart. */
function OllamaBar() {
  const ollama = useOllama();
  const [other, setOther] = useState(false);
  if (!ollama.data) return null;
  const mine = ollama.data.found.find((server) => server.url !== ollama.data.url);
  if (ollama.data.changed && ollama.data.connected && !other) return null;
  if (!mine && ollama.data.connected && !other) return null;
  return <OllamaConnect report={ollama.data} found={mine} other={other} onOther={setOther} onLook={() => void ollama.refetch()} />;
}

function OllamaConnect({
  report,
  found,
  other,
  onOther,
  onLook,
}: {
  report: OllamaReport;
  found: OllamaReport['found'][number] | undefined;
  other: boolean;
  onOther: (other: boolean) => void;
  onLook: () => void;
}) {
  const use = useSetOllama();
  const [url, setUrl] = useState('');
  const put = (address: string) => use.mutate(address, { onSuccess: () => onOther(false) });
  if (other)
    return (
      <Card aria-label={t('Other address')} className="p-[18px]">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-64 flex-1">
            <TextField label={t('Address of the Ollama')} value={url} placeholder="http://192.168.1.20:11434" onChange={(event) => setUrl(event.target.value)} error={use.error?.message} />
          </div>
          <Button onClick={() => onOther(false)}>{t('Back')}</Button>
          <Button variant="primary" busy={use.isPending} disabled={!url.trim()} onClick={() => put(url.trim())}>
            {t('Test and use it')}
          </Button>
        </div>
      </Card>
    );
  if (found)
    return (
      <StateBar
        label="Ollama"
        state={t('OLLAMA FOUND')}
        tone="wait"
        line={
          use.error
            ? use.error.message
            : found.this_computer
              ? t('on this computer, {0} models. Nothing to install, nothing to restart.', found.models.length)
              : t('{0}, {1} models. Nothing to install, nothing to restart.', found.url, found.models.length)
        }
      >
        <Button onClick={() => onOther(true)}>{t('Other address')}</Button>
        <Button variant="primary" busy={use.isPending} onClick={() => put(found.url)}>
          {t('Use it')}
        </Button>
      </StateBar>
    );
  return (
    <StateBar label="Ollama" state={t('NO OLLAMA')} tone="bad" line={t('{0} does not answer. Start Ollama. On Linux it must also listen outside: OLLAMA_HOST=0.0.0.0', report.url)}>
      <Button onClick={() => onOther(true)}>{t('Other address')}</Button>
      <Button variant="primary" onClick={onLook}>
        {t('Look again')}
      </Button>
    </StateBar>
  );
}
