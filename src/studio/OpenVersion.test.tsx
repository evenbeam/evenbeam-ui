import { FetchStub, renderRoutes } from '../test/render';
import { OpenVersion } from './OpenVersion';

const GATES = '/api/v1/agents/triage/versions/2/gates';

function open(runs: unknown[]) {
  const stub = new FetchStub().on('GET', GATES, 200, []).on('GET', '/api/v1/runs', 200, runs);
  for (const run of runs as { id: string }[]) stub.on('GET', `/api/v1/runs/${run.id}`, 200, run);
  stub.install();
  const calls = { onRun: vi.fn(), onGate: vi.fn(), onChoose: vi.fn() };
  renderRoutes([{ path: '/', element: <OpenVersion agent="support/triage" number={2} {...calls} /> }], '/');
  return calls;
}

describe('Studio from the page of an agent', () => {
  it('draws nothing: the user chooses what to build', async () => {
    const { onRun, onGate, onChoose } = open([]);

    await vi.waitFor(() => expect(onChoose).toHaveBeenCalledTimes(1));
    expect(onRun).not.toHaveBeenCalled();
    expect(onGate).not.toHaveBeenCalled();
  });

  it('opens the try that works now', async () => {
    const run = { id: 'r1', status: 'running', started_from: 'support/triage@v2', gate_id: null };
    const { onRun, onChoose } = open([run]);

    await vi.waitFor(() => expect(onRun).toHaveBeenCalledWith(expect.objectContaining({ id: 'r1' })));
    expect(onChoose).not.toHaveBeenCalled();
  });
});
