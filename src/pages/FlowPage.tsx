import { Check, FilePlus2, FolderOpen, Redo2, Rocket, Save, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useSavedWorkflows, useSavedWorkflowVersion, useSaveWorkflow, useVersions } from '../api/queries';
import type { FlowStep } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, EmptyState, ErrorState, StateBar, useToast } from '../components/ui';
import { useTryFlow } from '../flow/api';
import { FlowCards } from '../flow/FlowCards';
import { FlowDraft } from '../flow/FlowDraft';
import { FlowTry } from '../flow/FlowTry';
import { SaveVersion } from '../flow/SaveVersion';
import { StepPanel } from '../flow/StepPanel';
import { StudioTabs } from '../flow/StudioTabs';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { useKept } from '../lib/useKept';
import { usePageTitle } from '../lib/usePageTitle';
import { useCanWrite, useProjectChoice, useWriteProject } from '../projects/ProjectContext';
import { SavedList } from '../studio/SavedWorkflows';
import { UndoHistory } from '../studio/UndoHistory';
import { useDebounced } from '../studio/useDebounced';

/** What the page keeps while the user looks at another one. */
interface Kept {
  name: string;
  steps: FlowStep[];
  /** The steps when they were loaded or saved. */
  saved: FlowStep[] | null;
  /** The saved workflow, and its newest version that the page knows. */
  workflow: { id: number; name: string; number: number } | null;
  agent: string | null;
  /** The address that the steps came from. */
  source: string | null;
  fields: Record<string, string>;
  /** The gate run that opened the page: the test board shows it. */
  run?: string | null;
}

const EMPTY: Kept = { name: 'flow', steps: FlowDraft.blank().steps, saved: null, workflow: null, agent: null, source: null, fields: {}, run: null };

/** The Studio of one agent: its steps from the question to the answer (canvas: Main). */
export function FlowPage() {
  const project = useWriteProject();
  // Another project has a draft of its own.
  return <FlowBoard key={project?.slug ?? ''} />;
}

function FlowBoard() {
  const project = useWriteProject();
  const access = useAccess();
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { selected: chosenProject, select } = useProjectChoice();
  const [kept, change] = useKept<Kept>(project ? `flow.${access?.username ?? ''}.${project.slug}` : null, EMPTY);
  const [selected, setSelected] = useState(0);
  const [saving, setSaving] = useState(false);
  const [listed, setListed] = useState(false);
  const [before, setBefore] = useState<Kept | null>(null);
  const canBuild = useCanWrite('run.create');
  usePageTitle(kept.name);

  const flow = new FlowDraft(kept.steps);
  const problem = flow.problem();
  const doubt = problem ? null : flow.doubt();
  const unsaved = kept.saved === null || !flow.same(new FlowDraft(kept.saved));

  // The addresses: ?agent=project/slug&v=3 and ?workflow=12&version=2.
  const [agentProject, agentSlug] = (params.get('agent') ?? '').split('/');
  const versions = useVersions(agentProject, agentSlug ?? '');
  const workflowId = params.get('workflow') ? Number(params.get('workflow')) : null;
  const workflowVersion = useSavedWorkflowVersion(workflowId, params.get('version') ? Number(params.get('version')) : null);
  const list = useSavedWorkflows();
  useEffect(() => {
    if (agentProject && chosenProject !== agentProject) select(agentProject);
  }, [agentProject, chosenProject, select]);
  const shown = useRef(kept.source);
  const keep = useRef(change);
  keep.current = change;
  shown.current = kept.source;
  // The agent went on while the page kept an older version.
  const own = useVersions(project?.slug ?? '', kept.agent ?? '');
  const from = Number(kept.source?.match(/@v(\d+)$/)?.[1] ?? 0);
  const newest = Math.max(0, ...(own.data ?? []).map((item) => item.number));

  // Undo: a flow that stays the same for 300 ms is one step.
  const history = useRef(new UndoHistory());
  const [, setTick] = useState(0);
  const settled = useDebounced(JSON.stringify(kept.steps), 300);
  useEffect(() => {
    history.current.push(settled);
    setTick((tick) => tick + 1);
  }, [settled]);
  const restore = useRef((state: string | null) => void state);
  restore.current = (state) => {
    if (state === null) return;
    const steps = JSON.parse(state) as FlowStep[];
    change({ steps });
    // The step that came back or changed is the one to look at.
    const at = steps.findIndex((step, index) => JSON.stringify(step) !== JSON.stringify(kept.steps[index]));
    setSelected((index) => (at >= 0 ? at : Math.min(index, steps.length - 1)));
    setTick((tick) => tick + 1);
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const action = UndoHistory.shortcut(event);
      if (!action || UndoHistory.inTextField(event.target)) return;
      event.preventDefault();
      restore.current(action === 'undo' ? history.current.undo() : history.current.redo());
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const load = useRef((next: Partial<Kept>) => void next);
  load.current = (next) => {
    // Work that nobody saved can come back.
    setBefore(unsaved && !flow.same(FlowDraft.blank()) ? kept : null);
    change({ ...EMPTY, ...next });
    setSelected(Math.max(0, (next.steps?.length ?? 1) - 1));
    history.current.reset();
    history.current.push(JSON.stringify(next.steps ?? EMPTY.steps));
    setParams({}, { replace: true });
  };
  useEffect(() => {
    if (!agentSlug || !versions.data?.length || project?.slug !== agentProject) return;
    const number = Number(params.get('v'));
    const version = versions.data.find((item) => item.number === number) ?? [...versions.data].sort((a, b) => b.number - a.number)[0];
    // This version is on the page already, maybe with changes that nobody saved.
    const run = params.get('run');
    if (shown.current === version.ref) {
      if (run) keep.current({ run });
      setParams({}, { replace: true });
      return;
    }
    const { steps } = FlowDraft.ofSpec(version.spec);
    load.current({ name: agentSlug, steps, saved: steps, agent: agentSlug, source: version.ref, run });
  }, [agentSlug, agentProject, project?.slug, versions.data, params, setParams]);
  useEffect(() => {
    const version = workflowVersion.data;
    if (!workflowId || !version) return;
    const opened = FlowDraft.ofWorkflow(version.workflow);
    // The list has both kinds: a test workflow opens on its own board.
    if (!opened) navigate(`/studio?workflow=${workflowId}&version=${version.number}`, { replace: true });
    else load.current({ name: version.workflow.name, steps: opened.steps, saved: opened.steps, workflow: { id: workflowId, name: version.workflow.name, number: version.number }, source: `${version.workflow.name} v${version.number}` });
  }, [workflowId, workflowVersion.data, navigate]);

  const trial = useTryFlow(project?.slug ?? '');
  const inputs = flow.inputs();
  // After a change the answer is not about this flow any more.
  const tried = trial.variables?.flow.same(flow) ?? false;
  const saveWorkflow = useSaveWorkflow();
  const save = () => {
    const id = kept.workflow?.name === kept.name ? kept.workflow.id : (list.data?.find((item) => item.name === kept.name)?.id ?? null);
    saveWorkflow.mutate(
      { id, workflow: flow.toWorkflow(kept.name), layout: {}, note: '', known: id !== null && id === kept.workflow?.id ? kept.workflow.number : undefined },
      {
        onSuccess: ({ workflowId: savedId, version }) => {
          change({ saved: flow.steps, workflow: { id: savedId, name: kept.name, number: version.number } });
          toast(version.created ? t('{0} v{1} saved.', kept.name, version.number) : t('No change: {0} v{1} is the same workflow.', kept.name, version.number), 'success');
        },
        onError: (error) => toast(error.message, 'error'),
      },
    );
  };

  if (!project || !canBuild) {
    return (
      <Page>
        <StudioTabs version={kept.agent ? kept.source : null} run={kept.run} />
        <Card>
          <EmptyState title={t('You cannot build agents in this project.')}>{t('Choose a project where you are an engineer or a lead.')}</EmptyState>
        </Card>
      </Page>
    );
  }
  if (saving) {
    return (
      <Page>
        <SaveVersion
          project={project}
          flow={flow}
          agent={kept.agent ?? undefined}
          name={kept.name}
          onDone={(agent, source) => change({ saved: flow.steps, agent, source })}
          onCancel={() => setSaving(false)}
        />
      </Page>
    );
  }
  const count = flow.steps.length + 1;
  const index = Math.min(selected, flow.steps.length - 1);
  const canVersion = access?.canIn('version.create', project.team ?? null, project.slug) ?? false;
  const error = versions.error ?? workflowVersion.error;
  return (
    <Page>
      <StudioTabs version={kept.agent ? kept.source : null} run={kept.run} />
      <header className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <nav aria-label={t('Path')} className="text-[13px] text-ink-muted">
            {project.slug} / {t('Workflows')} / <span className="text-ink">{kept.name}</span>
          </nav>
          <h1 className="text-2xl leading-tight font-semibold text-strong">
            <input
              aria-label={t('Name of the flow')}
              className="-ml-1.5 w-full max-w-[460px] rounded-md border border-transparent bg-transparent px-1.5 hover:border-line focus:border-primary-500 focus:outline-none"
              value={kept.name}
              maxLength={100}
              onChange={(event) => change({ name: event.target.value })}
            />
          </h1>
          <p className="text-sm text-ink-muted">
            {count === 1 ? t('1 step') : count === 2 ? t('2 steps · 1 link') : t('{0} steps · {1} links', count, count - 1)}
            {kept.source && ` · ${t('from {0}', kept.source)}`}
            {unsaved ? ` · ${t('unsaved changes')}` : ''}
            {kept.agent && from > 0 && newest > from && (
              <>
                {' · '}
                <button type="button" className="cursor-pointer text-link hover:underline" onClick={() => setParams({ agent: `${project.slug}/${kept.agent}`, v: String(newest) }, { replace: true })}>
                  {t('v{0} is newer. Open it', newest)}
                </button>
              </>
            )}
            {before && (
              <>
                {' · '}
                <button
                  type="button"
                  className="cursor-pointer text-link hover:underline"
                  onClick={() => {
                    change(before);
                    setSelected(0);
                    setBefore(null);
                  }}
                >
                  {t('Bring back {0}', before.name)}
                </button>
              </>
            )}
          </p>
        </div>
        <div className="relative flex flex-wrap gap-2">
          <Button aria-label={t('Undo')} title={t('Undo (Ctrl+Z)')} disabled={!history.current.canUndo} onClick={() => restore.current(history.current.undo())}>
            <Undo2 aria-hidden className="size-4" />
          </Button>
          <Button aria-label={t('Redo')} title={t('Redo (Ctrl+Shift+Z or Ctrl+Y)')} disabled={!history.current.canRedo} onClick={() => restore.current(history.current.redo())}>
            <Redo2 aria-hidden className="size-4" />
          </Button>
          <Button onClick={() => load.current({})}>
            <FilePlus2 aria-hidden className="size-4" /> {t('New')}
          </Button>
          <Button aria-expanded={listed} onClick={() => setListed(!listed)}>
            <FolderOpen aria-hidden className="size-4" /> {t('Open')}
          </Button>
          <Button busy={saveWorkflow.isPending} disabled={!kept.name.trim() || !unsaved} onClick={save}>
            {unsaved ? <Save aria-hidden className="size-4" /> : <Check aria-hidden className="size-4" />} {unsaved ? t('Save') : t('Saved')}
          </Button>
          {canVersion && (
            <Button variant="primary" disabled={problem !== null} onClick={() => setSaving(true)}>
              <Rocket aria-hidden className="size-4" /> {t('Save as a version')}
            </Button>
          )}
          {listed && (
            <div role="dialog" aria-label={t('Saved workflows')} className="eb-pop absolute top-[46px] right-0 z-30 max-h-96 w-80 overflow-y-auto rounded-xl border border-line-strong bg-pop p-1.5" onKeyDown={(event) => event.key === 'Escape' && setListed(false)}>
              <SavedList
                onOpen={(id, version) => {
                  setListed(false);
                  setParams({ workflow: String(id), version: String(version) });
                }}
              />
            </div>
          )}
        </div>
      </header>
      {error && <ErrorState error={error} />}
      <StateBar
        label={t('State')}
        state={problem ? t('NOT READY') : doubt ? t('CHECK THE FIELD') : t('READY')}
        tone={problem || doubt ? 'wait' : 'good'}
        line={problem ?? doubt ?? t('The flow is linked from start to end. The last step is the answer of the agent.')}
      />
      <FlowCards
        flow={flow}
        project={project.slug}
        selected={index}
        onSelect={setSelected}
        onInsert={(at, kind) => {
          change({ steps: flow.insert(at, kind).steps });
          setSelected(at);
        }}
        onRemove={(at) => {
          change({ steps: flow.remove(at).steps });
          setSelected(index > at || index === flow.steps.length - 1 ? Math.max(0, index - 1) : index);
        }}
      />
      <div className="grid items-start gap-3.5 lg:grid-cols-[5fr_6fr]">
        <StepPanel
          flow={flow}
          index={index}
          project={project.slug}
          onChange={(next, at) => {
            change({ steps: next.steps });
            setSelected(at);
          }}
        />
        <FlowTry
          project={project?.slug ?? ''}
          flow={flow}
          inputs={inputs}
          fields={kept.fields}
          onField={(name, value) => change({ fields: { ...kept.fields, [name]: value } })}
          onTry={() => trial.mutate({ flow, fields: Object.fromEntries(inputs.map((name) => [name, kept.fields[name] ?? ''])) })}
          busy={trial.isPending}
          blocked={problem !== null}
          error={tried ? trial.error : null}
          answer={tried ? trial.data : undefined}
          asked={trial.variables?.fields ?? {}}
        />
      </div>
    </Page>
  );
}
