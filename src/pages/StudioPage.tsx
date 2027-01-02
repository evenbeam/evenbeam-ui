import { SpendButton } from '../spend/SpendButton';
import { TokensLeft } from '../projects/TokensLeft';
import {
  Background,
  BackgroundVariant,
  ReactFlow,
  ReactFlowProvider,
  SelectionMode,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type IsValidConnection,
  type OnConnectEnd,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { AlignStartHorizontal, AlignStartVertical, Cable, Copy, Download, FilePlus2, History, LayoutGrid, Link2, Maximize, Minus, Play, Plus, Redo2, Sparkles, Trash2, Undo2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useFleet, useNodeSpecs, useRun, useSavedWorkflows, useSavedWorkflowVersion, useSaveWorkflow, useStartRun, useValidation } from '../api/queries';
import { useRunEvents } from '../api/runEvents';
import type { NodeDescription, Run, ValidationResult } from '../api/types';
import { useAccess } from '../auth/session';
import { useCanWrite, useProjectChoice, useWriteProject } from '../projects/ProjectContext';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Button, ErrorState, Menu, Spinner, useToast, type MenuItem, type StateTone } from '../components/ui';
import { cn } from '../lib/utils';
import { QueuePlace } from '../runs/QueuePlace';
import { ContinueRunButton } from '../runs/ContinueRunButton';
import { RunControls } from '../runs/RunControls';
import { useInstalledLabs } from '../labs/installed';
import { LineButtons, NextNodeGhost, OnCanvas, PortMenu, RefusedLine, type Point } from '../studio/CanvasHints';
import { AddNodeWindow, type Fit } from '../studio/AddNodeWindow';
import { AnswersPane } from '../studio/AnswersPane';
import type { AnswerRow } from '../studio/AnswerTable';
import { BeamLine } from '../studio/BeamLine';
import { NodeNames } from '../studio/NodeNames';
import { OpenWindow } from '../studio/OpenWindow';
import { ResultPane } from '../studio/ResultPane';
import { RunAnswers } from '../studio/RunAnswers';
import { RunTimes } from '../studio/RunTimes';
import { SaveWindow } from '../studio/SaveWindow';
import { NodeSettings } from '../studio/settings/NodeSettings';
import { StageLine } from '../studio/StageLine';
import { StudioPanel, type PanelTab } from '../studio/StudioPanel';
import { StudioStages } from '../studio/StudioStages';
import { StudioTop } from '../studio/StudioTop';
import { TimesPane } from '../studio/TimesPane';
import { useNodeAnswers } from '../studio/useNodeAnswers';
import { GateProgress } from '../gates/GateProgress';
import { formatSeconds } from '../lib/format';
import type { LineState, StudioEdge, StudioNode } from '../studio/model';
import { nodeResult } from '../studio/nodeResult';
import { NodeDataWindow } from '../studio/NodeDataWindow';
import { NODE_WIDTH, nodeHeight } from '../studio/nodeSize';
import { stageOf, type StageKey } from '../studio/stages';
import { OpenVersion } from '../studio/OpenVersion';
import { RunStory } from '../studio/RunStory';
import { QuestionsCheck } from '../studio/QuestionsCheck';
import { StartFrom, TEMPLATES, type Template } from '../studio/StartFrom';
import { FlowDraft } from '../flow/FlowDraft';
import { DataPath } from '../data/DataPath';
import { StudioStart } from '../studio/StudioStart';
import { SchemaDefaults } from '../studio/SchemaDefaults';
import { useSavedValues } from '../studio/useSavedValues';
import { WorkflowPlan, type MissingStep } from '../studio/WorkflowPlan';
import { useTheme } from '../theme/theme';
import { VersionSwitch, type SavedRef } from '../studio/SavedWorkflows';
import { StudioNodeCard } from '../studio/StudioNodeCard';
import { UndoHistory } from '../studio/UndoHistory';
import { useDebounced } from '../studio/useDebounced';
import { Wiring, type Link as WiringLink, type OpenPort, type Refusal } from '../studio/Wiring';
import { WorkflowGraph } from '../studio/WorkflowGraph';
import { t } from '../i18n';

const NODE_TYPES = { studio: StudioNodeCard };
const EDGE_TYPES = { beam: BeamLine };
const COLUMN = 292;
/** Room for the buttons under the nodes, and for the next node on the right. */
const VIEW = { padding: { top: '28px', bottom: '64px', left: '40px', right: '40px' }, maxZoom: 1, minZoom: 0.35 } as const;
const VIEW_WITH_NEXT = { ...VIEW, padding: { ...VIEW.padding, right: '300px' } } as const;
interface StudioState {
  text: string;
  tone: StateTone;
  line: string;
}
/** A whole agent as one node: it has its own page, and gates make it. */
const FLOW_NODE = 'agent_flow';
/** One draft for each user and project: two people can use one browser. */
const draftKey = (username: string, project: string | null) => `evenbeam.studio.draft.${username}.${project ?? '*'}`;

export function StudioPage() {
  const specs = useNodeSpecs();
  const { selected } = useProjectChoice();
  if (specs.error) {
    return (
      <div className="p-6">
        <ErrorState error={specs.error} />
      </div>
    );
  }
  if (specs.isPending) return <Spinner label={t('Loading the node catalog')} />;
  return (
    <ReactFlowProvider>
      {/* Another project has its own draft: the canvas starts again. */}
      <StudioEditor key={selected ?? ''} specs={specs.data} />
    </ReactFlowProvider>
  );
}

type Positions = Record<string, { x: number; y: number }>;

/**
 * The workflow on the canvas, kept in the browser between visits, so
 * changes that are not saved yet survive a reload. ``saved`` is the saved
 * version it started from; ``baseline`` is that version as JSON.
 */
interface Draft {
  name: string;
  workflow: ReturnType<typeof WorkflowGraph.toWorkflow>;
  positions: Positions;
  saved?: SavedRef | null;
  baseline?: string | null;
  origin?: Origin | null;
  /** The last run and the graph that it ran. */
  run?: string | null;
  ran?: string | null;
}

function readDraft(key: string): Draft | null {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? 'null') as Draft | null;
  } catch {
    window.localStorage.removeItem(key);
    return null;
  }
}

/** The agent version or suite that filled the workflow, and the values that it gave. */
interface Origin {
  from: string;
  /** "project/agent" when an agent version filled it. */
  agent?: string;
  values: Record<string, Record<string, unknown>>;
}

function StudioEditor({ specs: named }: { specs: NodeDescription[] }) {
  const specs = useMemo(() => NodeNames.plain(named), [named]);
  const graph = useMemo(() => new WorkflowGraph(specs), [specs]);
  const theme = useTheme();
  const access = useAccess();
  const toast = useToast();
  const flow = useReactFlow();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const runParam = params.get('run');
  const workflowParam = params.get('workflow');
  const versionParam = params.get('version');
  const agentParam = params.get('agent');
  const { selected: chosenProject, select: selectProject } = useProjectChoice();
  const DRAFT_KEY = draftKey(access?.username ?? '', chosenProject);

  const [name, setName] = useState('workflow');
  const [nodes, setNodes, onNodesChange] = useNodesState<StudioNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<StudioEdge>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [runId, setRunId] = useState<string | null>(runParam);
  // The graph of the last run: after a change its answers do not fit.
  const [ran, setRan] = useState<string | null>(null);
  const loaded = useRef(false);
  const [saved, setSaved] = useState<SavedRef | null>(null);
  const [baseline, setBaseline] = useState<string | null>(null);
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [saving, setSaving] = useState(false);
  // Set before a load: the next workflow becomes the saved baseline.
  const takeBaseline = useRef(false);
  // Set before a load: the next graph is the one of the run on the canvas.
  const takeRan = useRef(false);
  const openedVersion = useRef<string | null>(null);
  // The user opened the version that is open already, to get its saved state back.
  const [again, setAgain] = useState(0);
  const history = useRef(new UndoHistory());
  const [, setHistoryTick] = useState(0);
  const labs = useInstalledLabs();
  const usable = useMemo(() => specs.filter((spec) => labs.isInstalled(spec.lab) && spec.type !== FLOW_NODE), [specs, labs]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [refusal, setRefusal] = useState<{ refusal: Refusal; at: Point } | null>(null);
  const [offer, setOffer] = useState<{ open: OpenPort; at: Point; drop: Point } | null>(null);
  // The window that adds a node: open for one part, or for all.
  const [shelf, setShelf] = useState<StageKey | 'all' | null>(null);
  const [listed, setListed] = useState(false);
  const [tab, setTab] = useState<PanelTab>('settings');
  const [panel, setPanel] = useState(true);
  const [blank, setBlank] = useState(false);
  // Work that nobody saved, before another workflow took the canvas.
  const [before, setBefore] = useState<Draft | null>(null);
  // An agent page opened Studio and nothing works on that version.
  const [choosing, setChoosing] = useState(false);
  // The columns stay tidy until the user moves a node.
  const [own, setOwn] = useState(false);
  // The node whose input and output the window shows.
  const [inside, setInside] = useState<string | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const project = useWriteProject();

  const frame = useCallback(
    (withNext = false) => {
      window.setTimeout(() => void flow.fitView({ ...(withNext ? VIEW_WITH_NEXT : VIEW), duration: 250 }), 60);
    },
    [flow],
  );

  // The panel under the canvas opens, closes and grows: the nodes stay in sight.
  useEffect(() => {
    const box = board.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    let height = box.clientHeight;
    let wait = 0;
    const watch = new ResizeObserver(() => {
      if (Math.abs(box.clientHeight - height) < 24) return;
      height = box.clientHeight;
      window.clearTimeout(wait);
      wait = window.setTimeout(() => void flow.fitView({ ...VIEW, duration: 200 }), 80);
    });
    watch.observe(box);
    return () => {
      window.clearTimeout(wait);
      watch.disconnect();
    };
  }, [flow]);

  const place = useCallback(
    (workflow: Draft['workflow'], positions?: Positions) => {
      const result = graph.fromWorkflow(workflow);
      setNodes(positions ? result.nodes.map((node) => (positions[node.id] ? { ...node, position: positions[node.id] } : node)) : WorkflowGraph.align(result.nodes, result.edges));
      setEdges(result.edges);
      return result;
    },
    [graph, setNodes, setEdges],
  );

  const load = useCallback(
    (workflowName: string, workflow: Draft['workflow'], positions?: Positions) => {
      const result = place(workflow, positions);
      if (result.unknown.length) toast(t('Unknown node types left out: {0}.', result.unknown.join(', ')), 'error');
      setName(workflowName);
      setSelected(null);
      history.current.reset();
      setOwn(Boolean(positions));
      frame(new WorkflowPlan(usable, result.nodes, result.edges).missing() !== null);
    },
    [place, usable, frame, toast],
  );

  const openDraft = useCallback(
    (draft: Draft) => {
      load(draft.name, draft.workflow, draft.positions);
      setSaved(draft.saved ?? null);
      setBaseline(draft.baseline ?? null);
      setOrigin(draft.origin ?? null);
      setRunId(draft.run ?? null);
      setRan(draft.ran ?? null);
    },
    [load],
  );

  // A run from the URL (e.g. a gate run) opens read-only with its graph.
  const linkedRun = useRun(runParam);
  const openedRun = useRef<string | null>(null);
  useEffect(() => {
    if (!runParam) openedRun.current = null;
    // Once per run: its graph does not change, also when the page draws again.
    if (runParam && linkedRun.data && openedRun.current !== runParam) {
      openedRun.current = runParam;
      load(linkedRun.data.workflow.name, linkedRun.data.workflow);
      setRunId(runParam);
    }
  }, [runParam, linkedRun.data, load]);

  const savedWorkflows = useSavedWorkflows();
  const newest = useRef((id: number): number | undefined => savedWorkflows.data?.find((item) => item.id === id)?.latest.number);
  newest.current = (id) => savedWorkflows.data?.find((item) => item.id === id)?.latest.number;
  // A saved version from the URL: /studio?workflow=<id>&version=<n>.
  const savedVersion = useSavedWorkflowVersion(workflowParam ? Number(workflowParam) : null, versionParam ? Number(versionParam) : null);
  useEffect(() => {
    const version = savedVersion.data;
    const key = `${workflowParam}@${versionParam}`;
    if (runParam || !version || openedVersion.current === key) return;
    if (FlowDraft.ofWorkflow(version.workflow)) {
      navigate(`/studio/flow?workflow=${workflowParam}&version=${versionParam}`, { replace: true });
      return;
    }
    openedVersion.current = key;
    // The page came back: the draft of this version has its unsaved changes and its run.
    const kept = loaded.current ? null : readDraft(DRAFT_KEY);
    loaded.current = true;
    if (kept?.saved?.id === Number(workflowParam) && kept.saved.number === Number(versionParam)) {
      openDraft(kept);
      return;
    }
    takeBaseline.current = true;
    load(version.workflow.name, version.workflow, version.layout as Positions);
    setSaved({ id: Number(workflowParam), name: version.workflow.name, number: version.number, versionId: version.id, latest: newest.current(Number(workflowParam)) });
    setRunId(null);
  }, [runParam, workflowParam, versionParam, savedVersion.data, load, navigate, DRAFT_KEY, openDraft, again]);

  // Otherwise, the draft of the last visit.
  useEffect(() => {
    if (loaded.current || runParam || workflowParam || agentParam) return;
    loaded.current = true;
    const draft = readDraft(DRAFT_KEY);
    if (draft) openDraft(draft);
  }, [DRAFT_KEY, runParam, workflowParam, agentParam, openDraft]);

  const workflow = useMemo(() => WorkflowGraph.toWorkflow(name, nodes, edges), [name, nodes, edges]);
  const workflowJson = useMemo(() => JSON.stringify(workflow), [workflow]);
  // Without the name: a new name does not change what a run gave.
  const graphJson = useMemo(() => JSON.stringify([workflow.nodes, workflow.edges]), [workflow]);
  useEffect(() => {
    if (!takeRan.current) return;
    takeRan.current = false;
    setRan(graphJson);
  }, [graphJson]);
  const positions = useMemo(() => Object.fromEntries(nodes.map((node) => [node.id, node.position])) as Positions, [nodes]);
  const readOnly = Boolean(runParam);
  const unsaved = saved !== null && baseline !== workflowJson;

  useEffect(() => {
    if (!takeBaseline.current) return;
    takeBaseline.current = false;
    setBaseline(workflowJson);
  }, [workflowJson]);

  useEffect(() => {
    if (readOnly || !loaded.current) return;
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ name, workflow, positions, saved, baseline, origin, run: runId, ran } satisfies Draft));
  }, [DRAFT_KEY, readOnly, name, workflow, positions, saved, baseline, origin, runId, ran]);

  // Undo history: a state that stays the same for 300 ms is one step.
  const snapshot = useMemo(() => JSON.stringify({ name, workflow, positions }), [name, workflow, positions]);
  const settled = useDebounced(snapshot, 300);
  useEffect(() => {
    if (readOnly || !loaded.current) return;
    history.current.push(settled);
    setHistoryTick((tick) => tick + 1);
  }, [settled, readOnly]);

  const restore = useCallback(
    (state: string | null) => {
      if (state === null) return;
      const parsed = JSON.parse(state) as { name: string; workflow: Draft['workflow']; positions: Positions };
      setName(parsed.name);
      place(parsed.workflow, parsed.positions);
      setSelected(null);
      setHistoryTick((tick) => tick + 1);
    },
    [place],
  );
  const undo = useCallback(() => restore(history.current.undo()), [restore]);
  const redo = useCallback(() => restore(history.current.redo()), [restore]);

  useEffect(() => {
    if (readOnly) return;
    const onKey = (event: KeyboardEvent) => {
      const action = UndoHistory.shortcut(event);
      if (UndoHistory.inTextField(event.target)) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a' && board.current?.contains(document.activeElement)) {
        event.preventDefault();
        setNodes((current) => current.map((node) => ({ ...node, selected: true })));
      }
      if (!action) return;
      event.preventDefault();
      if (action === 'undo') undo();
      else redo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [readOnly, undo, redo, setNodes]);

  const checked = useDebounced(workflow, 400);
  const validation = useValidation(checked, checked.nodes.length > 0);
  useIssues(validation.data, setNodes);

  const nodeRuns = useRun(runId);
  const fleet = useFleet();
  const progress = useRunEvents(runId, () => void nodeRuns.refetch());
  useEffect(() => {
    if (!runId) return;
    const recorded = Object.fromEntries((nodeRuns.data?.nodes ?? []).map((node) => [node.node_id, node.status]));
    const statuses = { ...recorded, ...progress.nodes };
    const results = Object.fromEntries((nodeRuns.data?.nodes ?? []).map((node, _, all) => [node.node_id, nodeResult(node, all)]));
    setNodes((current) => current.map((node) => ({ ...node, data: { ...node.data, status: statuses[node.id], result: results[node.id] } })));
  }, [runId, progress.nodes, nodeRuns.data, setNodes]);

  const wiring = useMemo(() => new Wiring(graph, usable, nodes, edges), [graph, usable, nodes, edges]);
  const isValidConnection: IsValidConnection<StudioEdge> = useCallback(
    (connection) => wiring.refuse({ source: connection.source, sourcePort: connection.sourceHandle ?? '', target: connection.target, targetPort: connection.targetHandle ?? '' }) === null,
    [wiring],
  );

  /** A place of the canvas box, with room for a small panel. */
  const inBoard = useCallback((x: number, y: number): Point => {
    const box = board.current?.getBoundingClientRect();
    if (!box) return { x: 0, y: 0 };
    return { x: Math.max(8, Math.min(x - box.left + 14, box.width - 292)), y: Math.max(50, Math.min(y - box.top + 14, box.height - 170)) };
  }, []);

  // A line that ends on a wrong port tells why; one that ends on the empty
  // canvas offers the nodes that fit there.
  const onConnectEnd: OnConnectEnd = useCallback(
    (event, state) => {
      const { fromNode, fromHandle, toNode, toHandle } = state;
      if (state.isValid || !fromNode || !fromHandle?.id) return;
      const point = 'changedTouches' in event ? event.changedTouches[0] : event;
      const at = inBoard(point.clientX, point.clientY);
      const forward = fromHandle.type === 'source';
      if (toNode && toHandle?.id) {
        const ends = [{ node: fromNode.id, port: fromHandle.id }, { node: toNode.id, port: toHandle.id }];
        const [source, target] = forward ? ends : ends.reverse();
        const refused = wiring.refuse({ source: source.node, sourcePort: source.port, target: target.node, targetPort: target.port });
        setOffer(null);
        setRefusal(refused && { refusal: refused, at });
      } else if (!toNode) {
        setRefusal(null);
        setOffer({ open: { node: fromNode.id, port: fromHandle.id, side: forward ? 'output' : 'input' }, at, drop: flow.screenToFlowPosition({ x: point.clientX, y: point.clientY }) });
      }
    },
    [wiring, flow, inBoard],
  );

  const connect = useCallback(
    (link: { source: string; sourcePort: string; target: string; targetPort: string }) => {
      setRefusal(null);
      const source = nodes.find((node) => node.id === link.source);
      const type = source ? graph.outputType(source.data.spec.type, link.sourcePort) : '';
      setEdges(wiring.withLines([graph.edge(link.source, link.sourcePort, link.target, link.targetPort, type)]));
    },
    [nodes, graph, wiring, setEdges],
  );
  const onConnect = useCallback(
    (connection: Connection) => connect({ source: connection.source, sourcePort: connection.sourceHandle ?? '', target: connection.target, targetPort: connection.targetHandle ?? '' }),
    [connect],
  );

  const template = TEMPLATES[nodes.some((node) => node.data.spec.type === 'schema_check') ? 1 : 0];
  const values = useSavedValues(template.key, project?.slug);

  /** Puts nodes and lines on the canvas; the columns stay tidy until the user moves a node. */
  const show = useCallback(
    (nextNodes: StudioNode[], nextEdges: StudioEdge[], free = own) => {
      setNodes(free ? nextNodes : WorkflowGraph.align(nextNodes, nextEdges));
      setEdges(nextEdges);
      setOffer(null);
      setRefusal(null);
      setShelf(null);
      if (!free) frame(new WorkflowPlan(usable, nextNodes, nextEdges).missing() !== null);
    },
    [own, usable, setNodes, setEdges, frame],
  );

  /** Adds one node with every clear line; ``drop`` is a place that the user chose. */
  const add = useCallback(
    (type: string, open?: OpenPort, drop?: Point) => {
      const from = open && nodes.find((node) => node.id === open.node);
      const right = Math.max(-COLUMN, ...nodes.map((node) => node.position.x)) + COLUMN;
      const at = drop ?? (from ? { x: from.position.x + (open.side === 'output' ? COLUMN : -COLUMN), y: from.position.y } : { x: right, y: 0 });
      while (!drop && nodes.some((node) => Math.abs(node.position.x - at.x) < NODE_WIDTH && Math.abs(node.position.y - at.y) < nodeHeight(node.data.spec))) at.y += 40;
      const node = { ...graph.createNode(type, at, new Set(nodes.map((item) => item.id))), selected: true };
      // The new node becomes the selection, so the panel shows its form.
      const lines = new Map([...wiring.connect(node, open), ...wiring.feed(node)].map((edge) => [edge.id, edge]));
      if (drop) setOwn(true);
      const all = wiring.withLines([...lines.values()]);
      show(values.fill([...nodes.map((item) => ({ ...item, selected: false })), node], all), all, own || Boolean(drop));
      setSelected(node.id);
    },
    [graph, nodes, wiring, own, show, values],
  );

  /** Puts a node between two ports of different types. */
  const bridge = useCallback(
    (type: string, { link }: Refusal) => {
      const ends = [link.source, link.target].map((id) => nodes.find((node) => node.id === id)?.position ?? { x: 0, y: 0 });
      const node = graph.createNode(type, { x: (ends[0].x + ends[1].x) / 2, y: Math.max(ends[0].y, ends[1].y) + 210 }, new Set(nodes.map((item) => item.id)));
      const lines = [...wiring.connect(node, { node: link.source, port: link.sourcePort, side: 'output' }, link.target), ...wiring.connect(node, { node: link.target, port: link.targetPort, side: 'input' })];
      show([...nodes, node], wiring.withLines(lines));
    },
    [graph, nodes, wiring, show],
  );

  const tidy = useCallback(() => {
    setOwn(false);
    setNodes((current) => WorkflowGraph.align(current, edges));
    frame(new WorkflowPlan(usable, nodes, edges).missing() !== null);
  }, [usable, nodes, edges, frame, setNodes]);

  /** Adds every node of a template that is not on the canvas, with its lines. */
  const complete = useCallback(
    (template: Template) => {
      let placed: StudioNode[] = nodes.map((node) => ({ ...node, selected: false }));
      let lines = edges;
      for (const type of template.types) {
        if (placed.some((node) => node.data.spec.type === type)) continue;
        const node = graph.createNode(type, { x: 0, y: placed.length * 40 }, new Set(placed.map((item) => item.id)));
        const now = new Wiring(graph, usable, placed, lines);
        lines = now.withLines([...new Map([...now.connect(node), ...now.feed(node)].map((edge) => [edge.id, edge])).values()]);
        placed = [...placed, node];
      }
      setOwn(false);
      show(values.fill(placed, lines), lines, false);
    },
    [nodes, edges, graph, usable, show, values],
  );

  // "Open as Studio node" on a lab page links here with ?add=<node type>.
  const addParam = params.get('add');
  const added = useRef<string | null>(null);
  useEffect(() => {
    if (!addParam || readOnly || added.current === addParam) return;
    added.current = addParam;
    if (specs.some((spec) => spec.type === addParam)) add(addParam);
    else toast(t('Unknown node type: {0}.', addParam), 'error');
    setParams(
      (current) => {
        current.delete('add');
        return current;
      },
      { replace: true },
    );
  }, [addParam, readOnly, specs, add, toast, setParams]);

  // Stable, because the canvas calls it again when the function changes.
  const onSelectionChange = useCallback(({ nodes: picked }: { nodes: StudioNode[] }) => {
    setSelected(picked[0]?.id ?? null);
    setChosen((current) => (current.length === picked.length && picked.every((node, index) => node.id === current[index]) ? current : picked.map((node) => node.id)));
  }, []);

  const start = useStartRun();
  const run = () => {
    setRan(graphJson);
    start.mutate(
      { workflow, versionId: saved && !unsaved ? saved.versionId : null, startedFrom: origin?.agent ? `${origin.agent.split('/')[0]}/${origin.from}` : null },
      {
        onSuccess: (accepted) => {
          setRunId(accepted.run_id);
          setTab('answers');
          setSelected(null);
          setNodes((current) => current.map((node) => ({ ...node, selected: false })));
        },
        onError: (error) => toast(error.message, 'error'),
      },
    );
  };

  const saveWorkflow = useSaveWorkflow();
  const save = (note: string) => {
    if (!name.trim()) {
      toast(t('Give the workflow a name first.'), 'error');
      return;
    }
    // Same name: a new version of that workflow; a new name: a new workflow.
    const id = saved?.name === name ? saved.id : (savedWorkflows.data?.find((item) => item.name === name)?.id ?? null);
    saveWorkflow.mutate(
      { id, workflow, layout: positions, note, known: id !== null && id === saved?.id ? saved.latest : undefined },
      {
        onSuccess: ({ workflowId, version }) => {
          setSaving(false);
          setSaved({ id: workflowId, name, number: version.number, versionId: version.id, latest: Math.max(version.number, saved?.id === workflowId ? (saved.latest ?? 0) : 0) });
          setBaseline(workflowJson);
          // The run on the canvas stays: it is the reason to save.
          openedVersion.current = `${workflowId}@${version.number}`;
          setParams({ workflow: String(workflowId), version: String(version.number) }, { replace: true });
          toast(version.created ? t('{0} v{1} saved.', name, version.number) : t('No change: {0} v{1} is the same workflow.', name, version.number));
        },
        onError: (error) => toast(error.message, 'error'),
      },
    );
  };
  const keepWork = () => {
    if (!readOnly && nodes.length > 0 && (unsaved || !saved)) setBefore({ name, workflow, positions, saved, baseline, origin, run: runId, ran });
  };
  const bringBack = (draft: Draft) => {
    loaded.current = true;
    openedVersion.current = draft.saved ? `${draft.saved.id}@${draft.saved.number}` : null;
    setParams(draft.saved ? { workflow: String(draft.saved.id), version: String(draft.saved.number) } : {}, { replace: true });
    openDraft(draft);
    setBefore(null);
  };
  const openSaved = (id: number, number: number) => {
    keepWork();
    setRunId(null);
    setOrigin(null);
    openedVersion.current = null;
    setAgain((count) => count + 1);
    setParams({ workflow: String(id), version: String(number) });
  };

  /** The page of an agent opened Studio: Undo brings back the workflow of the last visit. */
  const leaveDraft = useCallback(() => {
    loaded.current = true;
    if (agentParam) StudioStart.took(agentParam, Number(params.get('v')));
    const last = window.localStorage.getItem(DRAFT_KEY);
    const draft = last ? (JSON.parse(last) as Draft) : null;
    if (draft?.workflow.nodes.length) history.current.push(JSON.stringify({ name: draft.name, workflow: draft.workflow, positions: draft.positions }));
    setParams({}, { replace: true });
  }, [DRAFT_KEY, agentParam, params, setParams]);
  /** Opens the start that the user chose, with its values. */
  const begin = (started: Draft['workflow'], from: string, agent?: string) => {
    load(started.name, started);
    if (agentParam) leaveDraft();
    setOrigin({ from, agent, values: Object.fromEntries(started.nodes.map((node) => [node.id, node.config ?? {}])) });
  };
  /** A try of the agent version works now: its own graph opens with it. */
  const openTry = useCallback(
    (open: Run) => {
      load(open.workflow.name, open.workflow);
      leaveDraft();
      setSaved(null);
      setBaseline(null);
      takeRan.current = true;
      setRunId(open.id);
      setOrigin({ from: `${agentParam!.split('/')[1]}@v${params.get('v')}`, agent: agentParam!, values: Object.fromEntries(open.workflow.nodes.map((node) => [node.id, node.config ?? {}])) });
    },
    [agentParam, load, leaveDraft, params],
  );
  const choose = useCallback(() => setChoosing(true), []);
  // The nodes of a start come from the project of the agent.
  const agentProject = agentParam?.split('/')[0];
  useEffect(() => {
    if (agentProject && chosenProject !== agentProject) selectProject(agentProject);
  }, [agentProject, chosenProject, selectProject]);
  const openGate = useCallback((id: string) => setParams({ run: id }, { replace: true }), [setParams]);
  /** Where a value of the selected node comes from. */
  const sourceOf = (field: string): string | undefined => {
    if (!selectedNode) return undefined;
    const same = (other: unknown) => other !== undefined && JSON.stringify(other) === JSON.stringify(selectedNode.data.config[field]);
    if (origin && same(origin.values[selectedNode.id]?.[field])) return t('from {0}', origin.from);
    return same(SchemaDefaults.of(selectedNode.data.spec.config_schema)[field]) ? t('default') : undefined;
  };

  const exportYaml = () => {
    const url = URL.createObjectURL(new Blob([WorkflowGraph.toYaml(workflow)], { type: 'application/yaml' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${workflow.name}.workflow.yaml`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const importYaml = async (file: File) => {
    try {
      const imported = WorkflowGraph.fromYaml(await file.text());
      keepWork();
      setParams({});
      setRunId(null);
      setSaved(null);
      setBaseline(null);
      setOrigin(null);
      load(imported.name, imported);
    } catch (error) {
      toast(error instanceof Error ? error.message : t('The file could not be read.'), 'error');
    }
  };

  /** The graph of a run as a new, unsaved workflow. */
  const editCopy = () => {
    loaded.current = true;
    setSaved(null);
    setBaseline(null);
    setOrigin(null);
    setRunId(null);
    setNodes((current) => current.map((node) => ({ ...node, data: { ...node.data, status: undefined, result: undefined } })));
    setParams({});
  };

  const clear = () => {
    keepWork();
    setParams(StudioStart.last(chosenProject) ?? {});
    setRunId(null);
    setNodes([]);
    setEdges([]);
    setName('workflow');
    setSelected(null);
    setSaved(null);
    setBaseline(null);
    setOrigin(null);
    openedVersion.current = null;
    history.current.reset();
    setBlank(false);
    setOwn(false);
  };

  const selectedNode = nodes.find((node) => node.id === selected);
  const running = Boolean(runId) && !nodeRuns.error && !progress.finished && nodeRuns.data?.status !== 'succeeded' && nodeRuns.data?.status !== 'failed' && nodeRuns.data?.status !== 'stopped' && nodeRuns.data?.status !== 'paused';
  const paused = Boolean(runId) && nodeRuns.data?.status === 'paused';
  const canRun = useCanWrite('run.create');
  const plan = useMemo(() => new WorkflowPlan(usable, nodes, edges), [usable, nodes, edges]);
  const missing = plan.missing();
  const ready = nodes.length > 0 && !missing;
  const verdict = nodeRuns.data ? new RunStory(nodeRuns.data).verdict : null;
  // The canvas changed after the run: its result is not about this workflow any more.
  const stale = !readOnly && ran !== null && ran !== graphJson;
  const versions = (fleet.data ?? []).filter((entry) => origin?.agent === `${entry.project}/${entry.agent}` || (runParam !== null && entry.gate?.run_id === runParam));
  const missingLink = runParam ? linkedRun.error : workflowParam ? savedVersion.error : null;
  const starting = nodes.length === 0 && !blank && !readOnly && (!agentParam || choosing);
  const unused = plan.unused();
  const cards = nodes.map((node) => (Boolean(node.data.unused) === unused.has(node.id) ? node : { ...node, data: { ...node.data, unused: unused.has(node.id) } }));
  const waiting = wiring.waiting();
  const suggestFor = chosen.length > 1 ? undefined : selectedNode && (unused.has(selectedNode.id) || !waiting) ? selectedNode : waiting;
  // A whole workflow still takes more checks: they read the answers.
  const extra = suggestFor ?? (ready && chosen.length === 0 && !verdict ? nodes.find((node) => node.data.spec.category === 'generate') : undefined);
  const next = extra && !starting && !running ? choices(wiring, extra, nodes, add, connect) : [];
  const gateNode = nodes.find((node) => node.data.spec.type === 'gate');
  const questions = readOnly || missing ? null : QuestionsCheck.of(nodes, values);
  const canStart = canRun && !readOnly && !paused && nodes.length > 0 && !missing && Boolean(validation.data?.valid) && !questions?.stops;
  // A report with its verdict is complete: the other inputs only add figures.
  const reported = new Set(edges.filter((edge) => nodes.find((node) => node.id === edge.target)?.data.spec.type === 'report').map((edge) => edge.target));
  const suggested = readOnly || running || paused || starting ? [] : wiring.suggestions().filter((line) => !reported.has(line.target));
  const ghost = !readOnly && !running && !starting && missing && suggested.length === 0 ? { spec: missing.spec, at: placeOf(missing, nodes), add: () => add(missing.spec.type, missing.open) } : null;
  const accept = (lines: StudioEdge[]) => setEdges(wiring.withLines(lines));
  const removeChosen = () => {
    const gone = new Set(chosen.length > 1 ? chosen : [selected]);
    setNodes((current) => current.filter((node) => !gone.has(node.id)));
    setEdges((current) => current.filter((edge) => !gone.has(edge.source) && !gone.has(edge.target)));
    setSelected(null);
    setChosen([]);
  };
  const alignChosen = (axis: 'x' | 'y') => {
    setOwn(true);
    setNodes((current) => {
      const line = Math.min(...current.filter((node) => chosen.includes(node.id)).map((node) => node.position[axis]));
      return current.map((node) => (chosen.includes(node.id) ? { ...node, position: { ...node.position, [axis]: line } } : node));
    });
  };
  /** Copies the selection with the lines between its nodes. */
  const duplicateChosen = () => {
    const taken = new Set(nodes.map((node) => node.id));
    const names = new Map<string, string>();
    const copies = nodes
      .filter((node) => chosen.includes(node.id))
      .map((node) => {
        const copy = graph.createNode(node.data.spec.type, { x: node.position.x + 40, y: node.position.y + 40 }, taken);
        taken.add(copy.id);
        names.set(node.id, copy.id);
        return { ...copy, selected: true, data: { ...copy.data, config: structuredClone(node.data.config) } };
      });
    const lines = edges
      .filter((edge) => names.has(edge.source) && names.has(edge.target))
      .map((edge) => graph.edge(names.get(edge.source)!, edge.sourceHandle ?? '', names.get(edge.target)!, edge.targetHandle ?? '', edge.data?.portType ?? ''));
    setOwn(true);
    setNodes([...nodes.map((node) => ({ ...node, selected: false })), ...copies]);
    setEdges([...edges, ...lines]);
  };
  const startBlank = () => {
    if (agentParam) leaveDraft();
    setBlank(true);
    frame(true);
  };
  const blankCanvas = () => {
    clear();
    setParams({}, { replace: true });
    setBlank(true);
  };
  /** The starts of an agent version: its steps or its gate. */
  const openAgent = (owner: string, agent: string, number: number) => {
    clear();
    setChoosing(false);
    setParams({ agent: `${owner}/${agent}`, v: String(number) });
  };

  /** What to do now, for the panel when no node is selected. */
  const nextStep = (): { hint: { title: string; why: string }; action?: ReactNode } | undefined => {
    if (readOnly) return undefined;
    if (starting) return { hint: { title: t('Choose a start'), why: t('It brings the nodes, the lines and the values.') } };
    if (nodes.length === 0) return { hint: { title: t('Your canvas is empty'), why: t('Press Add a node and add what you want, in any order.') } };
    if (paused) return { hint: { title: t('The run is paused'), why: t('Resume goes on with the same run and asks only for the answers that miss. Stop ends it.') } };
    if (running) return { hint: { title: t('It runs now'), why: t('The nodes count their answers. You can save, or leave this page: the run goes on.') } };
    if (suggested.length > 0) {
      return {
        hint: { title: suggested.length === 1 ? t('Connect 1 line') : t('Connect {0} lines', suggested.length), why: t('The dashed lines have one possible place.') },
        action: (
          <Button variant="primary" onClick={() => accept(suggested)}>
            <Cable aria-hidden className="size-4" /> {t('Connect {0}', suggested.length)}
          </Button>
        ),
      };
    }
    if (missing) {
      return {
        hint: missing,
        action: (
          <Button onClick={() => complete(template)}>
            <Sparkles aria-hidden className="size-4" /> {t('Finish it')}
          </Button>
        ),
      };
    }
    if (nodeRuns.data?.can_continue && !stale) return { hint: { title: t('The run stopped'), why: t('A new run can take over its answers and ask only for the rest. Run asks for all answers again.') } };
    if (verdict && !stale) {
      return verdict === 'PASS'
        ? { hint: { title: t('The gate says {0}', verdict), why: t('Create a version of an agent from this run. Its own gate decides if it can go live.') } }
        : { hint: { title: t('The gate says {0}', verdict), why: t('The reason is in the result. Change the prompt, the model or the data, then run again.') } };
    }
    if (questions) {
      return {
        hint: questions,
        action: (
          <Link to={DataPath.newDataset(origin?.agent)} className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.secondary)}>
            {t('Add questions')}
          </Link>
        ),
      };
    }
    if (nodeRuns.data?.status === 'succeeded' && !stale) return { hint: { title: t('The run is done'), why: t('Click a node to see what it gave.') } };
    return { hint: { title: t('Ready to run'), why: t('The run asks the model each row, and the gate decides. You do not have to save first.') } };
  };
  const step = nextStep();
  const insideNode = nodes.find((node) => node.id === inside);

  // What the run on the canvas gave. A run from before a change says nothing about the nodes of now.
  const record = nodeRuns.data;
  const shownRun = stale ? undefined : record;
  const asking = RunAnswers.node(record);
  const incoming = useNodeAnswers(runId, asking?.node_id ?? '', { working: running, enabled: Boolean(asking?.total) && !asking?.outputs });
  const answers = useMemo(() => (record ? RunAnswers.of(record, (incoming.data ?? []).map((answer) => answer.row as unknown as AnswerRow)) : null), [record, incoming.data]);
  const story = useMemo(() => (record ? new RunStory(record) : null), [record]);
  const summary = story?.summary() ?? null;
  const count = record && GateProgress.answers(record);
  const has: Record<PanelTab, boolean> = { answers: Boolean(asking || summary), settings: Boolean(selectedNode), times: Boolean(record?.nodes.some((node) => node.started_at)) };
  const shownTab: PanelTab = has[tab] ? tab : has.settings ? 'settings' : has.answers ? 'answers' : 'settings';
  const gaveResult = summary !== null && !(selectedNode && GateProgress.isAnswer(selectedNode.data.spec.type));
  const lineState = (edge: StudioEdge): LineState => {
    if (!shownRun) return 'idle';
    const state = (id: string) => shownRun.nodes.find((node) => node.node_id === id);
    const [from, to] = [state(edge.source), state(edge.target)];
    if (from?.status !== 'succeeded') return 'waits';
    if (to?.status === 'succeeded') return 'done';
    if (to?.status === 'running') return running ? 'runs' : 'held';
    return (to?.answered ?? 0) > 0 ? 'held' : 'waits';
  };
  const lines = edges.map((edge): StudioEdge => ({ ...edge, data: { portType: edge.data?.portType ?? '', state: lineState(edge) } }));
  const sha = nodes.find((node) => node.data.spec.type === 'dataset_loader')?.data.config.sha256;
  const stages = StudioStages.of(nodes, missing ? stageOf(missing.spec) : null, answers?.total || values.rows(String(sha)), shownRun, stale ? null : verdict);

  const state: StudioState = starting
    ? { text: '', tone: 'none', line: '' }
    : running || paused
      ? RunStory.now(record)
      : questions && (questions.stops || !verdict || stale)
        ? { text: questions.state, tone: 'wait', line: questions.title }
        : stateOf(missing, validation.data, nodes.length, shownRun, verdict, saved, origin, suggested.length);
  const went = record?.finished_at ? formatSeconds((Date.parse(record.finished_at) - Date.parse(record.created_at)) / 1000) : '';
  const far = running && record?.status === 'running' && count && state.tone === 'wait' ? [t('{0} of {1}', count.done, count.total), GateProgress.leftText(record, count)].filter(Boolean).join(', ') : shownRun && verdict ? went : record?.status === 'stopped' && count && !stale ? t('{0} of {1}, no verdict', count.done, count.total) : state.line;
  const more: MenuItem[] = [
    { label: t('New workflow'), Icon: FilePlus2, onSelect: clear },
    ...(!readOnly ? [{ label: t('Redo'), Icon: Redo2, onSelect: redo }] : []),
    ...(nodes.length > 0 ? [{ label: t('Export YAML'), Icon: Download, onSelect: exportYaml }] : []),
    ...(saved ? [{ label: t('Runs of this workflow'), Icon: History, onSelect: () => void navigate(`/runs?workflow=${saved.id}`) }] : []),
    ...(runId ? [{ label: t('Copy the link to this run'), Icon: Link2, onSelect: () => void navigator.clipboard?.writeText(`${window.location.origin}${window.location.pathname}?run=${runId}`).then(() => toast(t('Copied'))) }] : []),
  ];
  const rest = count ? count.total - count.done : 0;
  return (
    <div className="flex min-h-[calc(100vh-57px)] flex-col">
      <StudioTop
        version={origin?.agent ? `${origin.agent.split('/')[0]}/${origin.from}` : (record?.started_from ?? (versions[0] ? versions[0].ref : null))}
        label={t('Workflow name')}
        name={starting ? t('New workflow') : name}
        readOnly={readOnly}
        onName={starting ? undefined : setName}
        state={starting ? null : state}
        line={
          <>
            {starting && <span>{t('not saved')}</span>}
            {!readOnly && saved && !starting && <VersionSwitch saved={saved} onOpen={openSaved} />}
            {far && <span>{far}</span>}
            {record?.status === 'queued' && <QueuePlace runId={runId} />}
            {readOnly && <span>{t('a run, it does not change')}</span>}
            {!readOnly && !starting && !running && (unsaved || (!saved && nodes.length > 0)) && <span>{saved ? t('changes not saved') : t('not saved')}</span>}
            {progress.lost && <span className="text-warn">{t('connection lost: reload the page')}</span>}
            {!readOnly && before && (
              <button type="button" className="cursor-pointer text-link hover:underline" onClick={() => bringBack(before)}>
                {t('Bring back {0}', before.name)}
              </button>
            )}
          </>
        }
      >
        {!starting && <TokensLeft project={project?.slug} />}
        {!readOnly && !starting && !running && !paused && (
          <Button size="sm" variant="ghost" className="min-h-9 px-2" aria-label={t('Undo')} title={t('Undo (Ctrl+Z)')} disabled={!history.current.canUndo} onClick={undo}>
            <Undo2 aria-hidden className="size-4" />
          </Button>
        )}
        <Button size="sm" className="min-h-9" onClick={() => setListed(true)}>
          {t('Open')}
        </Button>
        {canRun && !readOnly && !starting && (
          <Button size="sm" className="min-h-9" disabled={nodes.length === 0} onClick={() => setSaving(true)}>
            {t('Save')}
          </Button>
        )}
        {(running || paused) && record && <RunControls runId={record.id} project={record.project ?? ''} status={record.status} stopLabel={t('Stop the run')} />}
        {readOnly && canRun && !running && !paused && nodes.length > 0 && (
          <Button size="sm" className="min-h-9" onClick={editCopy} title={t('Opens the same nodes as a workflow that you can change and run.')}>
            <Copy aria-hidden className="size-4" /> {t('Edit and run')}
          </Button>
        )}
        {canRun && !readOnly && !running && !paused && !starting && (
          <SpendButton
            project={project?.slug ?? ''}
            work={() => ({ workflow })}
            title={t('Run the workflow')}
            size="sm"
            variant={shownRun ? 'secondary' : 'primary'}
            className="min-h-9"
            onSpend={run}
            busy={start.isPending}
            disabled={!canStart}
            hint={canStart ? undefined : (missing?.title ?? validation.data?.issues[0]?.message)}
          >
            {!(shownRun && record?.can_continue) && <Play aria-hidden className="size-3.5" />} {!shownRun ? t('Run') : record?.can_continue ? t('Start from zero') : t('Run again')}
          </SpendButton>
        )}
        {!running && !paused && record?.can_continue && (readOnly || (ran !== null && !stale)) && (
          <ContinueRunButton runId={record.id} project={record.project ?? ''} label={rest > 0 ? t('Run the other {0}', rest) : undefined} onContinue={(next) => (readOnly ? setParams({ run: next }) : setRunId(next))} />
        )}
        {!starting && <Menu label={t('More')} items={more} />}
      </StudioTop>
      {missingLink && (
        <div className="p-4">
          <ErrorState error={missingLink} />
        </div>
      )}
      {agentParam && !choosing && <OpenVersion key={`${agentParam}@${params.get('v')}`} agent={agentParam} number={Number(params.get('v'))} onRun={openTry} onGate={openGate} onChoose={choose} />}
      <StageLine stages={stages} onPick={readOnly || starting ? undefined : setShelf} />
      <div ref={board} className="relative min-h-[380px] flex-1 overflow-hidden bg-canvas/80 [&>.react-flow]:absolute! [&>.react-flow]:inset-0">
        <ReactFlow<StudioNode, StudioEdge>
          nodes={cards}
          edges={suggested.length ? [...lines, ...suggested.map(asSuggestion)] : lines}
          nodeTypes={NODE_TYPES}
          edgeTypes={EDGE_TYPES}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeDragStop={() => setOwn(true)}
          onConnect={onConnect}
          isValidConnection={isValidConnection}
          onConnectStart={() => {
            setRefusal(null);
            setOffer(null);
          }}
          onConnectEnd={readOnly ? undefined : onConnectEnd}
          onPaneClick={() => {
            setRefusal(null);
            setOffer(null);
          }}
          onSelectionChange={onSelectionChange}
          connectionRadius={36}
          selectionOnDrag={!readOnly}
          panOnDrag={readOnly ? true : [1, 2]}
          selectionKeyCode={null}
          multiSelectionKeyCode={['Shift', 'Meta', 'Control']}
          selectionMode={SelectionMode.Partial}
          nodesConnectable={!readOnly}
          nodesDraggable
          onNodeDoubleClick={(_, node) => record && setInside(node.id)}
          zoomOnDoubleClick={false}
          deleteKeyCode={readOnly ? null : ['Backspace', 'Delete']}
          colorMode={theme}
          className="[--xy-background-color:transparent]"
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} color="var(--eb-line-strong)" />
          {!readOnly && !running && chosen.length < 2 && selectedNode && (
            <LineButtons kind="cut" lines={edges.filter((edge) => edge.source === selectedNode.id || edge.target === selectedNode.id)} nodes={nodes} onPick={({ id }) => setEdges((current) => current.filter((edge) => edge.id !== id))} />
          )}
          {suggested.length > 0 && <LineButtons kind="accept" lines={suggested} nodes={nodes} onPick={(line) => accept([line])} />}
          {ghost && <NextNodeGhost spec={ghost.spec} at={ghost.at} onAdd={ghost.add} />}
        </ReactFlow>
        {starting && (
          <StartFrom
            specs={usable}
            latest={savedWorkflows.data?.[0]}
            values={values}
            onStart={begin}
            onOpen={openSaved}
            version={agentParam ? { project: agentParam.split('/')[0], agent: agentParam.split('/')[1], number: Number(params.get('v')) } : undefined}
            onBlank={startBlank}
          />
        )}
        {!readOnly && !starting && (
          <div role="toolbar" aria-label={t('Canvas')} className="absolute bottom-4 left-5 z-10 flex gap-2">
            <Button size="sm" className="min-h-9 bg-pop" onClick={() => setShelf(missing ? stageOf(missing.spec) : 'all')}>
              <Plus aria-hidden className="size-4" /> {t('Add a node')}
            </Button>
            {suggested.length > 0 && (
              <Button size="sm" variant="primary" className="min-h-9" onClick={() => accept(suggested)} title={t('Make the dashed lines real')}>
                <Cable aria-hidden className="size-4" /> {t('Connect {0}', suggested.length)}
              </Button>
            )}
          </div>
        )}
        {!starting && nodes.length > 0 && chosen.length < 2 && (
          <div role="group" aria-label={t('View')} className="absolute right-4 bottom-4 z-10 flex items-center gap-0.5 text-xs text-ink-muted">
            <span className="mr-2 hidden sm:inline" title={t('Drag an area to choose nodes. Shift and click adds one. Del deletes, Ctrl+A chooses all.')}>
              {t('Space and drag to move')}
            </span>
            <ViewButton label={t('Zoom out')} onClick={() => void flow.zoomOut({ duration: 200 })} Icon={Minus} />
            <ViewButton label={t('Zoom in')} onClick={() => void flow.zoomIn({ duration: 200 })} Icon={Plus} />
            <ViewButton label={t('Show all nodes')} onClick={() => frame(missing !== null)} Icon={Maximize} />
            {!readOnly && <ViewButton label={t('Put the nodes in order, left to right')} onClick={tidy} Icon={LayoutGrid} />}
          </div>
        )}
        {!readOnly && chosen.length > 1 && (
          <div role="toolbar" aria-label={t('Selection')} className="eb-pop absolute right-4 bottom-4 z-10 flex items-center gap-1.5 rounded-xl border border-line-strong bg-pop py-1.5 pr-2 pl-3.5 text-[13px]">
            <span className="mr-1.5 font-semibold text-link">{t('{0} selected', chosen.length)}</span>
            <button type="button" className={TOOL} onClick={() => alignChosen('x')}>
              <AlignStartVertical aria-hidden className="size-4" /> {t('Align left')}
            </button>
            <button type="button" className={TOOL} onClick={() => alignChosen('y')}>
              <AlignStartHorizontal aria-hidden className="size-4" /> {t('Align top')}
            </button>
            <button type="button" className={TOOL} onClick={duplicateChosen}>
              <Copy aria-hidden className="size-4" /> {t('Duplicate')}
            </button>
            <button type="button" className={cn(TOOL, 'text-fail')} onClick={removeChosen}>
              <Trash2 aria-hidden className="size-4" /> {t('Delete')}
            </button>
          </div>
        )}
        {refusal && <RefusedLine refusal={refusal.refusal} at={refusal.at} onBridge={(spec) => bridge(spec.type, refusal.refusal)} onReplace={connect} onClose={() => setRefusal(null)} />}
        {!refusal && offer && <PortMenu port={NodeNames.port(offer.open.port)} options={wiring.fits(offer.open)} at={offer.at} onPick={(spec) => add(spec.type, offer.open, offer.drop)} onClose={() => setOffer(null)} />}
      </div>
      {!starting && (
        <StudioPanel
          node={selectedNode}
          title={shownTab === 'times' ? t('Times') : selectedNode ? selectedNode.data.spec.title : shownTab === 'answers' && has.answers ? (gaveResult ? t('Gate') : t('Answers')) : t('Next step')}
          tab={shownTab}
          answers={gaveResult ? t('Result') : answers?.list.length ? t('Answers {0}', answers.list.length) : t('Answers')}
          has={has}
          note={shownTab === 'times' && record?.usage ? t('{0} in all, {1} tokens', went, (record.usage.prompt_tokens + record.usage.completion_tokens).toLocaleString()) : shownTab === 'settings' && selectedNode && !readOnly ? t('saved with the workflow') : undefined}
          open={panel}
          onOpen={setPanel}
          onTab={setTab}
          onData={selectedNode && record ? () => setInside(selectedNode.id) : undefined}
        >
          {shownTab === 'times' && record ? (
            <TimesPane times={new RunTimes(record, specs)} />
          ) : shownTab === 'answers' && answers && gaveResult && summary && story ? (
            <ResultPane summary={summary} answers={answers} reason={verdict === 'PASS' ? '' : story.reason()} stale={stale}>
              {record?.gate_id ? (
                <Link to={`/gates/${record.gate_id}`} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, BUTTON_VARIANTS.primary)}>
                  {t('Open gate #{0}', record.gate_id)}
                </Link>
              ) : (
                !stale &&
                access?.can('version.create') && (
                  <Link to={`/runs/${runId}/version`} title={t('A try does not count for an agent. Its own gate decides if it can go live.')} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, verdict === 'PASS' ? BUTTON_VARIANTS.primary : BUTTON_VARIANTS.secondary)}>
                    {t('Create a version')}
                  </Link>
                )
              )}
            </ResultPane>
          ) : shownTab === 'answers' && answers && has.answers ? (
            <AnswersPane answers={answers} working={running} stopped={whyNoMore(record, rest)} />
          ) : selectedNode && chosen.length < 2 ? (
            <NodeSettings
              key={selectedNode.id}
              node={selectedNode}
              nodes={nodes}
              edges={edges}
              project={project?.slug ?? ''}
              workflow={workflow}
              values={values}
              readOnly={readOnly}
              run={record?.nodes.find((node) => node.node_id === selected)}
              source={sourceOf}
              original={origin ? origin.values[selectedNode.id] : undefined}
              onChange={(config) => setNodes((current) => current.map((node) => (node.id === selected ? { ...node, data: { ...node.data, config } } : node)))}
              onDelete={removeChosen}
            />
          ) : (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-6 py-5">
              <div className="min-w-60 flex-1">
                <h3 className="text-[17px] font-semibold text-strong">{chosen.length > 1 ? t('{0} nodes selected', chosen.length) : (step?.hint.title ?? t('Select a node to see what it does.'))}</h3>
                <p className="text-[13px] text-ink-soft">{chosen.length > 1 ? t('Drag one of them to move them all.') : step?.hint.why}</p>
              </div>
              {chosen.length < 2 && step?.action}
              {!readOnly &&
                chosen.length < 2 &&
                next.slice(0, SHOWN).map((choice) => (
                  <Button key={choice.key} size="sm" className="min-h-9" title={choice.spec.description} onClick={choice.onPick}>
                    {choice.line ? <Cable aria-hidden className="size-3.5 text-link" /> : <Plus aria-hidden className="size-3.5 text-link" />} {choice.label}
                  </Button>
                ))}
            </div>
          )}
        </StudioPanel>
      )}
      {insideNode && record && <NodeDataWindow runId={runId} node={insideNode} runs={record.nodes} lines={edges} onClose={() => setInside(null)} />}
      {shelf && (
        <AddNodeWindow
          specs={usable}
          stage={shelf === 'all' ? null : shelf}
          after={extra?.data.spec.title}
          fits={next}
          wanted={missing?.spec.type}
          onAdd={(type) => add(type, missing?.spec.type === type ? missing.open : undefined)}
          onClose={() => setShelf(null)}
        />
      )}
      {listed && <OpenWindow specs={usable} current={saved?.id} onOpen={openSaved} onAgent={openAgent} onBlank={blankCanvas} onImport={(file) => void importYaml(file)} onClose={() => setListed(false)} />}
      {saving && !readOnly && <SaveWindow name={name} next={saved?.name === name ? (saved.latest ?? saved.number) + 1 : 1} busy={saveWorkflow.isPending} onName={setName} onSave={save} onClose={() => setSaving(false)} />}
    </div>
  );
}

/** What the answers so far are worth when no more come. */
function whyNoMore(run: Run | undefined, rest: number): { title: string; line: string } | undefined {
  if (run?.status === 'paused') return { title: t('Paused, no verdict yet'), line: t('Resume goes on with the same run and asks only for the answers that miss. Stop ends it.') };
  if (run?.status === 'stopped') return { title: t('Stopped, no verdict'), line: run.can_continue && rest > 0 ? t('A new run can take over these answers and ask only the other {0}.', rest) : t('These are the answers that came before the stop.') };
  if (run?.status === 'failed') return { title: t('The run failed'), line: new RunStory(run).reason() };
  return undefined;
}

function ViewButton({ label, Icon, onClick }: { label: string; Icon: typeof Plus; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="grid size-8 place-items-center rounded-lg hover:bg-raised hover:text-ink">
      <Icon aria-hidden className="size-4" />
    </button>
  );
}

const TOOL = 'inline-flex min-h-9 items-center gap-2 rounded-lg px-3 text-[13px] text-ink hover:bg-raised disabled:opacity-45';
const SHOWN = 3;

/** A line that the user can accept: dashed, and not a part of the workflow. */
function asSuggestion(edge: StudioEdge): StudioEdge {
  return { ...edge, id: `suggested ${edge.id}`, selectable: false, deletable: false, focusable: false, style: { ...edge.style, strokeWidth: 1.5, strokeDasharray: '5 5', opacity: 0.6 } };
}

/** Lines to nodes of the canvas first, then new nodes. */
function choices(wiring: Wiring, node: StudioNode, nodes: StudioNode[], add: (type: string, open?: OpenPort) => void, connect: (link: WiringLink) => void): Fit[] {
  const lines = wiring.links(node).map((link): Fit => {
    const target = nodes.find((item) => item.id === link.target)!;
    const alone = nodes.filter((item) => item.data.spec.type === target.data.spec.type).length === 1;
    return { key: `${link.sourcePort}-${link.target}-${link.targetPort}`, label: t('Connect to {0}', alone ? target.data.spec.title : target.id), spec: target.data.spec, line: true, onPick: () => connect(link) };
  });
  const added = wiring.next(node).map(({ spec, open }): Fit => ({ key: spec.type, label: spec.title, spec, onPick: () => add(spec.type, open) }));
  return [...lines, ...added];
}

/** Where the missing node will stand: left of an open input, else on the right. */
function placeOf(step: MissingStep, nodes: StudioNode[]): Point {
  if (nodes.length === 0) return { x: 0, y: 0 };
  const waits = step.open && nodes.find((node) => node.id === step.open!.node);
  const data = stageOf(step.spec) === 'data';
  const middle = nodes.reduce((sum, node) => sum + node.position.y + nodeHeight(node.data.spec) / 2, 0) / nodes.length;
  const at = {
    x: waits ? waits.position.x - COLUMN : data ? Math.min(...nodes.map((node) => node.position.x)) : Math.max(...nodes.map((node) => node.position.x)) + COLUMN,
    y: waits ? waits.position.y : middle - nodeHeight(step.spec) / 2,
  };
  while (nodes.some((node) => Math.abs(node.position.x - at.x) < NODE_WIDTH + 16 && at.y < node.position.y + nodeHeight(node.data.spec) + 12 && at.y + nodeHeight(step.spec) + 12 > node.position.y)) at.y += 14;
  return at;
}

/** The state of the workflow in one or two words, and why. */
function stateOf(missing: MissingStep | null, result: ValidationResult | undefined, nodes: number, last: Run | undefined, verdict: string | null, saved: SavedRef | null, origin: Origin | null, open: number): StudioState {
  const from = !saved && origin ? t('from {0}', origin.from) : '';
  if (nodes === 0) return { text: t('EMPTY'), tone: 'none', line: '' };
  const run = last?.status;
  if (missing && open > 0) return { text: t('NOT CONNECTED'), tone: 'wait', line: open === 1 ? t('One line is clear.') : t('{0} lines are clear.', open) };
  if (missing) return { text: missing.state, tone: 'wait', line: missing.title };
  if (result && !result.valid) return { text: t('{0} TO FIX', result.issues.length), tone: 'bad', line: result.issues[0].message };
  if (run === 'failed') return { text: t('RUN FAILED'), tone: 'bad', line: from };
  if (run === 'stopped') return { text: t('STOPPED'), tone: 'none', line: from };
  if (run === 'succeeded' && verdict) return { text: t(verdict), tone: RunStory.tone(verdict), line: from };
  if (run === 'succeeded') return { text: t('RUN DONE'), tone: 'good', line: from };
  return { text: result ? t('READY') : t('CHECKING'), tone: result ? 'good' : 'none', line: from };
}

/** Puts the validation issues on their nodes. */
function useIssues(result: ValidationResult | undefined, setNodes: ReturnType<typeof useNodesState<StudioNode>>[1]) {
  useEffect(() => {
    if (!result) return;
    setNodes((current) =>
      current.map((node) => {
        const issues = result.issues.filter((issue) => issue.node === node.id);
        return issues.length === node.data.issues.length && issues.every((issue, i) => issue.message === node.data.issues[i]?.message)
          ? node
          : { ...node, data: { ...node.data, issues } };
      }),
    );
  }, [result, setNodes]);
}
