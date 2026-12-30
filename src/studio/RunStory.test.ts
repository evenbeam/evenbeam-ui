import type { NodeRun, Run } from '../api/types';
import { RUN } from '../test/fixtures';
import { nodeResult } from './nodeResult';
import { RunStory } from './RunStory';

const node = (id: string, type: string, outputs: Record<string, unknown> | null, more: Partial<NodeRun> = {}): NodeRun => ({ ...RUN.nodes[0], node_id: id, node_type: type, outputs, ...more });
const rate = (name: string, k: number) => ({ name, k, n: 4, proportion: k / 4, lower: k / 8, upper: 0.95, confidence: 0.95 });
const check = (name: string, verdict: string, kind = 'rate') => ({ name, kind, verdict, n: 4, observed: 0.25, threshold: 0.8, details: {} });

const DATASET = node('dataset', 'dataset_loader', { dataset: { items: [{ id: 'a', fields: { question: 'Day 3?' }, expected: 'yes' }, { id: 'b', fields: { question: 'Day 20?' }, expected: 'no' }] } });
const ANSWERS = node('answers', 'generate', {
  predictions: {
    rows: [
      { item_id: 'a', rerun: 0, output: 'yes', expected: 'yes' },
      { item_id: 'b', rerun: 0, output: 'yes', expected: 'no' },
      { item_id: 'b', rerun: 1, output: 'no', expected: 'no' },
    ],
  },
});
const MATCH = node('match', 'match_scorer', { rate: rate('match', 2), scores: { passed: { a: true, b: false } } });
const LATENCY = node('latency', 'latency_profile', { latency: { n: 4, p50: 1, p95: 2, samples_s: [1, 2] } });
const GATE = (verdict: string, checks: unknown[]) => node('gate', 'gate', { verdict: { verdict, checks, exit_code: 1 } });

function run(nodes: NodeRun[], more: Partial<Run> = {}): Run {
  const workflow = {
    name: 'refunds',
    nodes: [{ id: 'gate', type: 'gate', config: { min_n_rate: 30, min_n_latency: 20 } }],
    edges: [{ source: 'answers', source_port: 'predictions', target: 'match', target_port: 'predictions' }],
  } as unknown as Run['workflow'];
  return { ...RUN, workflow, nodes, ...more } as Run;
}

describe('RunStory', () => {
  const failed = run([DATASET, ANSWERS, MATCH, LATENCY, GATE('FAIL', [check('match', 'FAIL'), check('latency_p95', 'PASS', 'latency')])]);

  it('tells which check failed and shows its wrong answers', () => {
    const story = new RunStory(failed);
    expect(story.verdict).toBe('FAIL');
    expect(story.reason()).toBe('1 of 2 checks did not pass: Task accuracy.');
    expect(story.wrong()).toEqual([{ check: 'match', node: 'match', rows: [{ id: 'b', asked: 'Day 20?', expected: 'no', got: 'yes' }] }]);
    expect(story.summary()?.latency?.p95).toBe(2);
  });

  it('tells how many answers the gate asks for', () => {
    expect(new RunStory(run([MATCH, GATE('NOT_ENOUGH_DATA', [check('match', 'NOT_ENOUGH_DATA')])])).reason()).toBe('Task accuracy has 4 answers, the gate asks for 30.');
  });

  it('names the node that broke', () => {
    const broken = run([node('answers', 'generate', null, { status: 'failed', error_message: 'model not found' })], { status: 'failed' });
    expect(new RunStory(broken).verdict).toBeNull();
    expect(new RunStory(broken).reason()).toBe('answers: model not found');
  });

  it('counts the answers of an open run and says when the model is silent', () => {
    const now = Date.parse('2026-12-29T10:05:00Z');
    const open = (last: string) =>
      run([node('answers', 'generate', null, { status: 'running', total: 40, answered: 12, last_answer_at: last })], { status: 'running', created_at: '2026-12-29T10:04:30Z', finished_at: null });
    expect(RunStory.now(open('2026-12-29T10:04:55Z'), now)).toEqual({ text: 'RUNNING', tone: 'wait', line: '12 of 40 answers · 30 s' });
    expect(RunStory.now(open('2026-12-29T10:01:00Z'), now)).toMatchObject({ text: 'NO ANSWER', tone: 'bad' });
    expect(RunStory.now(undefined).text).toBe('STARTING');
  });
});

describe('nodeResult', () => {
  it('is green or red only for what the gate decided', () => {
    const runs = [MATCH, LATENCY, GATE('FAIL', [check('match', 'FAIL'), check('latency_p95', 'PASS', 'latency')])];
    expect(runs.map((item) => nodeResult(item, runs)?.tone)).toEqual(['bad', 'good', 'bad']);
    expect(nodeResult(MATCH)?.tone).toBe('none');
    expect(nodeResult(ANSWERS, runs)).toEqual({ text: '3 answers', tone: 'none' });
    expect(nodeResult(GATE('NOT_ENOUGH_DATA', []))).toEqual({ text: 'NOT ENOUGH DATA', tone: 'wait' });
  });

  it('counts while the node asks, and says that it broke', () => {
    expect(nodeResult(node('answers', 'generate', null, { status: 'running', total: 40, answered: 10 }))).toEqual({ text: '10 of 40 answers', tone: 'wait', done: 0.25 });
    expect(nodeResult(node('answers', 'generate', null, { status: 'failed' }))).toEqual({ text: 'failed', tone: 'bad' });
  });

  it('shows the rate that stopped the gate when a node has several', () => {
    const schema = node('schema', 'schema_check', { json_valid: rate('json_valid', 4), schema_valid: rate('schema_valid', 4), enum_valid: rate('enum_valid', 1) });
    const runs = [schema, GATE('FAIL', [check('json_valid', 'PASS'), check('schema_valid', 'PASS'), check('enum_valid', 'FAIL')])];
    expect(nodeResult(schema, runs)).toMatchObject({ text: '0.25 [0.13, 0.95]', tone: 'bad' });
  });
});
