import type { AuditEntry, FleetEntry, GateRun } from '../api/types';
import { FAILED_GATE, FLEET } from '../test/fixtures';
import { AgentRelease } from './AgentRelease';
import { Happening } from './Happening';
import { ReleaseStep } from './ReleaseStep';

const [LIVE, CANDIDATE] = FLEET;

function step(...entries: FleetEntry[]): ReleaseStep {
  return ReleaseStep.of(AgentRelease.fromFleet(entries)[0]);
}

function candidate(verdict: string): FleetEntry {
  return { ...CANDIDATE, gate: { ...FAILED_GATE, verdict } as GateRun };
}

describe('where an agent is', () => {
  it('names the work for the newest version', () => {
    expect(step(LIVE, candidate('PASS'))).toMatchObject({ word: 'TO APPROVE', action: 'Decide', waits: true });
    expect(step(LIVE, candidate('PASS')).looks).toEqual(['done', 'done', 'done', 'done', 'now']);
    expect(step(LIVE, candidate('NOT_ENOUGH_DATA'))).toMatchObject({ word: 'NOT ENOUGH DATA', action: 'Add questions', to: '/agents/support/triage?tab=datasets' });
    expect(step(LIVE, candidate('FAIL')).looks).toEqual(['done', 'done', 'bad', 'open', 'open']);
    expect(step({ ...LIVE, stage: 'dev', gate: null })).toMatchObject({ word: 'NO GATE YET', action: 'Run a gate' });
  });

  it('puts a live version that fails over everything else', () => {
    const broken = { ...LIVE, failing: true, gate: { ...LIVE.gate!, verdict: 'FAIL' } as GateRun };
    expect(step(broken, candidate('PASS'))).toMatchObject({ word: 'LIVE FAILS', waits: true });
    const agents = AgentRelease.fromFleet([{ ...LIVE, agent: 'a' }, { ...CANDIDATE, agent: 'b' }, { ...broken, agent: 'c' }]);
    expect(ReleaseStep.byWork(agents).map((agent) => agent.head.agent)).toEqual(['c', 'b', 'a']);
  });
});

describe('what happened', () => {
  const entry = (action: string, target: string, detail: Record<string, unknown> = {}): AuditEntry => ({ id: 1, at: '2026-12-31T10:00:00Z', actor: 'lena', action, target, reason: '', detail });
  const text = (item: AuditEntry) => Happening.of([item], [FAILED_GATE])[0]?.parts.map((part) => part.text).join('');

  it('tells an entry of the log as a sentence', () => {
    expect(text(entry('gate.run', 'version:support/triage@v2', { run_id: 'run-7' }))).toBe('lena ran a gate of triage v2: FAIL');
    expect(text(entry('version.stage', 'version:support/triage@v2', { from: 'dev', to: 'candidate' }))).toBe('lena made triage v2 a candidate');
    expect(text(entry('version.stage', 'version:support/triage@v1', { from: 'production', to: 'retired' }))).toBe('lena retired triage v1');
  });

  it('leaves out what does not belong to the work', () => {
    expect(text(entry('provider.key.set', 'provider:groq'))).toBeUndefined();
  });
});
