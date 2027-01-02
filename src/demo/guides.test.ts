import type { Estimate, GateRun, Run } from '../api/types';
import { demoWorkshop } from './DemoWorkshop';
import { GUIDES } from './guides';

const call = <T>(method: string, path: string, body: Record<string, unknown> = {}) => demoWorkshop.answer(method, `/api/v1${path}`, new URL('https://demo/?project=support'), body) as T;
const begin = (key: string) => GUIDES.find((guide) => guide.key === key)!.before();
const gateOf = (version: number) => call<GateRun>('POST', `/agents/refund-bot/versions/${version}/gates`);

describe('the guides of the demo', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('stops at the token limit and goes on with the rest', () => {
    begin('tokens');
    const estimate = call<Estimate>('POST', '/estimates', { gate: { agent: 'refund-bot', version: 2 } });
    expect(estimate.tokens_left).toBe(6000);
    expect(estimate.calls).toBe(75);
    expect(estimate.tokens).toBeGreaterThan(6000);
    const gate = gateOf(2);
    vi.advanceTimersByTime(60_000);
    const run = call<Run>('GET', `/runs/${gate.run_id}`);
    expect(run).toMatchObject({ status: 'stopped', error: expect.stringContaining('tokens left today') });
    expect([gate.verdict, gate.can_continue]).toEqual(['STOPPED', true]);
    expect(run.nodes.find((node) => node.node_type === 'generate')!.answered).toBe(29);

    GUIDES.find((guide) => guide.key === 'tokens')!.steps.forEach((step) => step.before?.());
    expect(call<Estimate>('POST', '/estimates', { rest_of: gate.run_id }).calls).toBe(75 - 29);
    const next = call<GateRun>('POST', `/gates/${gate.id}/continue`);
    vi.advanceTimersByTime(60_000);
    call('GET', `/runs/${next.run_id}`);
    expect(next.verdict).toBe('PASS');
  });

  it('pauses without an end, and the result is the same', () => {
    begin('pause');
    const gate = gateOf(2);
    vi.advanceTimersByTime(6000);
    call('POST', `/runs/${gate.run_id}/pause`);
    vi.advanceTimersByTime(600_000);
    expect(call<Run>('GET', `/runs/${gate.run_id}`).status).toBe('paused');
    call('POST', `/runs/${gate.run_id}/resume`);
    vi.advanceTimersByTime(60_000);
    call('GET', `/runs/${gate.run_id}`);
    expect(gate.verdict).toBe('PASS');
  });

  it('fails the version that is worse than the live one', () => {
    begin('worse');
    const gate = gateOf(3);
    vi.advanceTimersByTime(60_000);
    call('GET', `/runs/${gate.run_id}`);
    expect(gate).toMatchObject({ verdict: 'FAIL', baseline: 'support/refund-bot@v1' });
  });

  it('ends an open gate before the next guide', () => {
    const gate = gateOf(2);
    vi.advanceTimersByTime(3000);
    begin('worse');
    expect(gate.verdict).toBe('STOPPED');
  });
});
