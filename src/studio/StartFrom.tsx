import { Plus } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useFleet, useSavedWorkflowVersion, useSuite, useSuites } from '../api/queries';
import type { FleetEntry, NodeDescription, SavedWorkflow, Workflow } from '../api/types';
import { ErrorState } from '../components/ui';
import { AgentRelease } from '../fleet/AgentRelease';
import { t } from '../i18n';
import { MiniGraph } from './MiniGraph';
import type { SavedValues } from './SavedValues';
import { useAgentWorkflow } from './useAgentWorkflow';
import { PLAIN, WorkflowStart } from './WorkflowStart';

export interface Template {
  key: string;
  title: string;
  types: string[];
}

/** Workflows that work from the start. */
export const TEMPLATES: Template[] = [
  { key: 'chat', title: t('Answer questions'), types: ['dataset_loader', 'model_ref', 'prompt_template', 'generate', 'match_scorer', 'latency_profile', 'gate'] },
  { key: 'extraction', title: t('Extract fields as JSON'), types: ['dataset_loader', 'model_ref', 'prompt_template', 'generate', 'schema_check', 'match_scorer', 'latency_profile', 'gate'] },
];

const CARDS = 2;

interface StartFromProps {
  specs: NodeDescription[];
  latest?: SavedWorkflow;
  values: SavedValues;
  onStart: (workflow: Workflow, from: string, agent?: string) => void;
  onOpen: (id: number, version: number) => void;
  onBlank: () => void;
  /** The version that an agent page opened: the starts are about it. */
  version?: { project: string; agent: string; number: number };
}

/** What an empty canvas offers: nothing, or a workflow that is filled and drawn before you open it. */
export function StartFrom({ specs, latest, values, onStart, onOpen, onBlank, version }: StartFromProps) {
  const fleet = useFleet().data;
  const suites = useSuites().data;
  const agents = useMemo(() => {
    const newest = (entry: FleetEntry) => entry.gate?.created_at ?? '';
    return AgentRelease.fromFleet(fleet ?? [])
      .map((agent) => agent.candidate ?? agent.head)
      .filter((entry) => PLAIN.includes(entry.agent_type))
      .sort((a, b) => newest(b).localeCompare(newest(a)));
  }, [fleet]);
  const free = CARDS - (latest ? 1 : 0);
  const shown = agents.slice(0, free);
  const templates = TEMPLATES.filter((template) => suites?.includes(template.key)).slice(0, free - shown.length);
  return (
    <div className="eb-pop absolute inset-0 z-10 overflow-y-auto bg-canvas/55 p-4">
      <div className="mx-auto flex min-h-full w-full max-w-[900px] flex-col justify-center gap-[18px] pt-10">
        <h2 className="text-lg font-semibold text-strong">{version ? t('What do you want to build with {0}?', `${version.agent} v${version.number}`) : t('Start from')}</h2>
        <div className="grid gap-3.5 md:grid-cols-3">
          <BlankCard onPick={onBlank} />
          {version ? (
            <VersionCards specs={specs} version={version} onStart={onStart} />
          ) : (
            <>
              {latest && <SavedCard specs={specs} saved={latest} onOpen={onOpen} />}
              {shown.map((entry) => (
                <AgentCard key={entry.ref} specs={specs} entry={entry} onStart={onStart} />
              ))}
              {templates.map((template) => (
                <SuiteCard key={template.key} specs={specs} template={template} values={values} onStart={onStart} />
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Your own workflow, from nothing. */
function BlankCard({ onPick }: { onPick: () => void }) {
  return (
    <button type="button" onClick={onPick} className="flex cursor-pointer flex-col gap-3 rounded-[14px] border border-primary-500 bg-pop p-[18px] text-left">
      <span className="text-[15px] font-semibold text-strong">{t('Blank canvas')}</span>
      <span aria-hidden className="grid h-[92px] w-full place-items-center rounded-lg bg-well text-link">
        <Plus className="size-6" />
      </span>
      <span className="text-xs text-ink-muted">{t('Build your own workflow.')}</span>
    </button>
  );
}

/** The parts of the version, or its whole gate. */
function VersionCards({ specs, version, onStart }: { specs: NodeDescription[]; version: NonNullable<StartFromProps['version']>; onStart: StartFromProps['onStart'] }) {
  const { parts, workflow, steps, error } = useAgentWorkflow(version.project, version.agent, version.number);
  const from = `${version.agent}@v${version.number}`;
  const start = (chosen: Workflow) => onStart(chosen, from, `${version.project}/${version.agent}`);
  if (error) return <ErrorState error={error} />;
  if (steps > 1) {
    return (
      <div className="flex flex-col gap-3 rounded-[14px] border border-line-strong bg-pop p-[18px] text-sm md:col-span-2">
        <span className="text-[15px] font-semibold text-strong">{t('{0} has {1} steps', from, steps)}</span>
        <span className="text-ink-soft">{t('This board asks one model. The gate of the agent asks all its steps.')}</span>
        <Link to={`/agents/${version.project}/${version.agent}?v=${version.number}`} className="text-link hover:underline">
          {t('Go to its gate')}
        </Link>
      </div>
    );
  }
  return (
    <>
      <StartCard specs={specs} title={t('Its model, prompt and questions')} workflow={parts} onPick={() => parts && start(parts)} />
      {workflow && <StartCard specs={specs} title={t('Its gate')} workflow={workflow} onPick={() => start(workflow)} />}
    </>
  );
}

function AgentCard({ specs, entry, onStart }: { specs: NodeDescription[]; entry: FleetEntry; onStart: StartFromProps['onStart'] }) {
  const { parts, workflow } = useAgentWorkflow(entry.project, entry.agent, entry.number);
  // An agent with steps opens in the flow, not on this canvas.
  if (parts && !workflow) return null;
  const from = `${entry.agent}@v${entry.number}`;
  return <StartCard specs={specs} title={`${entry.agent} v${entry.number}`} workflow={workflow} onPick={() => workflow && onStart(workflow, from, `${entry.project}/${entry.agent}`)} />;
}

function SuiteCard({ specs, template, values, onStart }: { specs: NodeDescription[]; template: Template; values: SavedValues; onStart: StartFromProps['onStart'] }) {
  const suite = useSuite(template.key).data?.suite;
  const workflow = useMemo(() => {
    if (!suite) return undefined;
    const field = suite.dataset.fields?.[0] ?? 'question';
    const prompt = values.for('prompt_template').find((item) => String(item.config.template).includes(`{${field}}`))?.config ?? { name: `${suite.name}-prompt`, version: '1', system: '', template: `{${field}}` };
    return WorkflowStart.ofSuite(suite, values.datasetFor(suite), { ...values.for('model_ref')[0]?.config, temperature: 0, max_tokens: 512 }, prompt);
  }, [suite, values]);
  return <StartCard specs={specs} title={template.title} workflow={workflow} onPick={() => workflow && onStart(workflow, t('suite {0}', template.key))} />;
}

function SavedCard({ specs, saved, onOpen }: { specs: NodeDescription[]; saved: SavedWorkflow; onOpen: StartFromProps['onOpen'] }) {
  const version = useSavedWorkflowVersion(saved.id, saved.latest.number).data;
  return <StartCard specs={specs} title={saved.name} tag={t('LAST SAVED')} workflow={version?.workflow} onPick={() => onOpen(saved.id, saved.latest.number)} />;
}

/** One start: the workflow drawn small, and the settings that it brings. */
function StartCard({ specs, title, tag, workflow, onPick }: { specs: NodeDescription[]; title: string; tag?: ReactNode; workflow: Workflow | undefined; onPick: () => void }) {
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={!workflow}
      className={`flex cursor-pointer flex-col gap-3 rounded-[14px] border bg-pop p-[18px] text-left hover:border-primary-500 disabled:cursor-default ${tag ? 'border-primary-500' : 'border-line-strong'}`}
    >
      <span className="flex w-full items-center justify-between gap-2">
        <span className="truncate text-[15px] font-semibold text-strong">{title}</span>
        {tag && <span className="shrink-0 text-[11px] font-bold text-link">{tag}</span>}
      </span>
      {workflow ? <MiniGraph workflow={workflow} specs={specs} /> : <span className="h-[92px] w-full animate-pulse rounded-lg bg-well" />}
      <span className="flex w-full flex-col gap-1.5">
        {workflow &&
          WorkflowStart.fills(workflow).map(({ label, value }) => (
            <span key={label} className="flex justify-between gap-2 text-xs">
              <span className="text-ink-muted">{label}</span>
              <span className="truncate font-mono text-ink">{value}</span>
            </span>
          ))}
      </span>
    </button>
  );
}
