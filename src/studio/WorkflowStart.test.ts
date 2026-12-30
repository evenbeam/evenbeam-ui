import type { AgentDatasets, GateSettingsView, NodeDescription, Version } from '../api/types';
import { DemoData } from '../demo/data';
import { QuestionsCheck } from './QuestionsCheck';
import { SavedValues } from './SavedValues';
import { WorkflowGraph } from './WorkflowGraph';
import { WorkflowPlan } from './WorkflowPlan';
import { WorkflowStart } from './WorkflowStart';

const SPECS = DemoData.nodes as NodeDescription[];
const chat = DemoData.suite('chat')!.suite;
const extraction = DemoData.suite('extraction')!.suite;
const version = {
  ref: 'support/refund-bot@v2',
  number: 2,
  spec: { model: 'llama3.2:3b', params: { temperature: 0.2 }, prompt: { name: 'refund-answer', version: '2', system: 'Say yes or no.', template: '{question}' } },
} as unknown as Version;
const node = (workflow: { nodes: { type: string; config?: Record<string, unknown> }[] }, type: string) => workflow.nodes.find((item) => item.type === type)?.config;

describe('WorkflowStart', () => {
  it('fills the gate of an agent version from the version, its dataset and its limits', () => {
    const settings = { suite: 'chat', settings: { suite: 'chat', rates: { match: 0.8 } } } as unknown as GateSettingsView;
    const datasets = { versions: [{ label: 'refund-golden@2', source: 'uploaded', number: 2, sha256: 'abc', current: true }] } as unknown as AgentDatasets;
    const workflow = WorkflowStart.ofVersion(version, chat, settings, datasets);
    expect(workflow.name).toBe('refund-bot-gate');
    expect(WorkflowStart.fills(workflow).map((fill) => fill.value)).toEqual(['refund-golden@2', 'llama3.2:3b', 'refund-answer@2', 'match ≥ 0.8, determinism ≥ 0.8']);
    expect(node(workflow, 'dataset_loader')).toMatchObject({ path: '', sha256: 'abc', expected_field: 'label' });
    expect(node(workflow, 'model_ref')).toMatchObject({ temperature: 0.2 });
  });

  it.each([chat, extraction])('makes a whole workflow of the suite $name', (suite) => {
    const workflow = WorkflowStart.ofSuite(suite, undefined, { alias: 'm' }, { name: 'p', template: '{x}' });
    const { nodes, edges, unknown } = new WorkflowGraph(SPECS).fromWorkflow(workflow);
    expect(unknown).toEqual([]);
    expect(new WorkflowPlan(SPECS, nodes, edges).missing()).toBeNull();
    // Each limit has a score and each score has a limit, else the gate stops.
    const scores = workflow.edges!.filter((edge) => edge.target === 'gate' && edge.target_port === 'rates').length;
    expect(Object.keys(node(workflow, 'gate')!.rates as object)).toHaveLength(scores);
  });
});

describe('SavedValues', () => {
  const models = { reachable: true, models: ['cloud', 'home'], details: [{ name: 'cloud', provider: 'groq', local: false }, { name: 'home', provider: 'ollama', local: true }] };
  const values = new SavedValues([{ name: 'refunds', latest: { number: 2, sha256: 'abc', rows: 8, fields: ['question', 'label'] } }], models, [{ name: 'ask', latest: { number: 3, system: '', template: '{question}' } }], chat);
  const graph = new WorkflowGraph(SPECS);

  it('fills the empty nodes, a local model first, and keeps what the user chose', () => {
    const empty = ['dataset_loader', 'model_ref', 'prompt_template'].map((type) => graph.createNode(type, { x: 0, y: 0 }, new Set()));
    const filled = values.fill(empty, []);
    expect(filled.map((item) => item.data.config)).toMatchObject([{ path: '', sha256: 'abc', expected_field: 'label' }, { alias: 'home' }, { name: 'ask', version: '3' }]);
    const own = { ...empty[1], data: { ...empty[1].data, config: { alias: 'cloud' } } };
    expect(values.fill([own], [])[0].data.config).toEqual({ alias: 'cloud' });
  });

  it('gives the gate a limit for each score that comes in', () => {
    const score = graph.createNode('match_scorer', { x: 0, y: 0 }, new Set());
    const gate = graph.createNode('gate', { x: 0, y: 0 }, new Set());
    const filled = values.fill([score, gate], [graph.edge(score.id, 'rate', gate.id, 'rates', 'rate')]);
    expect(filled[1].data.config.rates).toEqual({ match: 0.7 });
  });
});

describe('QuestionsCheck', () => {
  const values = new SavedValues([{ name: 'sorular', latest: { number: 1, sha256: 'own', rows: 8, fields: ['question', 'label'] } }], undefined, [], chat);
  const nodes = (dataset: Record<string, unknown>) => {
    const { nodes: made } = new WorkflowGraph(SPECS).fromWorkflow(WorkflowStart.ofSuite(chat, dataset, { alias: 'm' }, { name: 'p', template: '{question}' }));
    return made;
  };

  it('stops a run without own questions', () => {
    expect(QuestionsCheck.of(nodes({}), values)).toMatchObject({ kind: 'none', stops: true });
    expect(QuestionsCheck.of(nodes({ path: 'suites/chat.jsonl' }), values)).toMatchObject({ kind: 'sample', stops: true });
  });

  it('says before the run that the questions are too few', () => {
    expect(QuestionsCheck.of(nodes({ sha256: 'own' }), values)).toMatchObject({ kind: 'few', stops: false, title: '8 of 59 questions' });
  });

  it('starts a suite with a dataset of the project that has its fields', () => {
    expect(values.datasetFor(chat)).toMatchObject({ name: 'sorular', sha256: 'own' });
    expect(values.datasetFor(extraction)).toBeUndefined();
  });
});
