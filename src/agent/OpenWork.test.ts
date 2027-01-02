import type { GateRun, RunSummary } from '../api/types';
import { OpenWork } from './OpenWork';

const run = (more: Partial<RunSummary>) => ({ id: 'r', status: 'running', created_at: new Date().toISOString(), ...more }) as RunSummary;

describe('OpenWork', () => {
  it('finds the open gates and the open Studio tries of the agents', () => {
    const work = OpenWork.of(
      [run({ started_from: 'support/triage@v2', answered: 5, total: 16 }), run({ gate_id: 9, status: 'paused' }), run({ status: 'succeeded', started_from: 'support/triage@v2' }), run({})],
      [{ id: 9, version: 'support/refund-bot@v1' } as GateRun],
    );
    expect(work.map((item) => [item.agent, item.title, item.state.text, item.link])).toEqual([
      ['support/triage', 'Studio try of v2', 'RUNNING', '/studio?agent=support/triage&v=2'],
      ['support/refund-bot', 'Gate #9 of v1', 'PAUSED', '/gates/9'],
    ]);
    expect(work[0].progress).toContain('5 of 16 answers');
  });
});
