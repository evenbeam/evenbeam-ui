import { describe, expect, it } from 'vitest';
import type { NodeDescription, Run } from '../api/types';
import { RunAnswers } from './RunAnswers';
import { RunTimes } from './RunTimes';

const items = [
  { id: 'q1', fields: { question: 'Can I return it?' }, expected: 'yes' },
  { id: 'q2', fields: { question: 'Is it free?' }, expected: 'no' },
];
const rows = [
  { item_id: 'q1', rerun: 0, output: 'Yes.', expected: 'yes', latency_s: 1, load_s: 2 },
  { item_id: 'q1', rerun: 1, output: 'Yes.', expected: 'yes', latency_s: 1 },
  { item_id: 'q2', rerun: 0, output: 'Yes.', expected: 'no', latency_s: 1 },
];
const node = (node_id: string, node_type: string, from: number, to: number | null, outputs: unknown = null) => ({
  node_id,
  node_type,
  status: to === null ? 'running' : 'succeeded',
  started_at: new Date(from * 1000).toISOString(),
  finished_at: to === null ? null : new Date(to * 1000).toISOString(),
  duration_s: null,
  outputs,
});
const run = (answers: unknown, to: number | null = 10, scores?: unknown) =>
  ({
    status: to === null ? 'running' : 'succeeded',
    workflow: {
      nodes: [
        { id: 'data', type: 'dataset_loader', config: {} },
        { id: 'answers', type: 'generate', config: { reruns: 2, concurrency: 3 } },
        { id: 'match', type: 'match_scorer', config: { scorer: { name: 'contains' } } },
      ],
      edges: [],
    },
    nodes: [node('data', 'dataset_loader', 0, 1, { dataset: { items } }), node('answers', 'generate', 1, to, answers), ...(scores ? [node('match', 'match_scorer', 10, 11, { scores: { passed: scores } })] : [])],
  }) as unknown as Run;

describe('the answers of a run', () => {
  it('has one line for each question and leaves the repeats out', () => {
    const answers = RunAnswers.of(run({ predictions: { rows } }));
    expect(answers.list.map((item) => [item.question, item.right])).toEqual([
      ['Can I return it?', true],
      ['Is it free?', false],
    ]);
    expect([answers.right, answers.total]).toEqual([1, 2]);
  });

  it('believes the result of the server more than its own look', () => {
    expect(RunAnswers.of(run({ predictions: { rows } }, 10, { q1: true, q2: true })).right).toBe(2);
  });

  it('shows the answers that came so far', () => {
    const answers = RunAnswers.of(run(null, null), [{ item_id: 'q1', output: null, error: 'timeout', expected: 'yes' } as never]);
    expect(answers.list).toHaveLength(1);
    expect(answers.list[0]).toMatchObject({ error: 'timeout', right: false });
    expect(answers.total).toBe(2);
  });
});

describe('the times of a run', () => {
  const specs = [
    { type: 'dataset_loader', title: 'Dataset', category: 'source' },
    { type: 'generate', title: 'Answers', category: 'generate' },
  ] as unknown as NodeDescription[];

  it('takes the load of the model out of the answers', () => {
    const times = new RunTimes(run({ predictions: { rows } }), specs);
    const bars = times.bars.map((bar) => [bar.name, bar.start, bar.end]);
    expect(bars).toContainEqual(['Questions', 0, 1]);
    expect(bars).toContainEqual(['Model starts', 1, 3]);
    expect(bars).toContainEqual(['Answers', 3, 10]);
    expect(times.total).toBe(10);
  });

  it('goes on to now while the run works', () => {
    expect(new RunTimes(run(null, null), specs, 5000).total).toBe(5);
  });
});
