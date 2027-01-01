import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppShell } from '../layout/AppShell';
import { FAILED_GATE, FLEET, ME, RUN } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';
import { FleetPage } from './FleetPage';
import { GateRunPage } from './GateRunPage';

const STATUS = {
  executor: 'celery',
  gateway: { reachable: true, egress_mode: 'local-only', providers: ['ollama'] },
  runs: { waiting: 0, running: 1 },
};

const routes = [
  {
    element: <AppShell />,
    children: [
      { path: '/fleet', element: <FleetPage /> },
      { path: '/gates/:id', element: <GateRunPage /> },
    ],
  },
];

function stub(): FetchStub {
  return new FetchStub().on('GET', '/api/v1/me', 200, ME).on('GET', '/api/v1/system/status', 200, STATUS);
}

describe('fleet', () => {
  it('shows each agent with its rate, candidate and state', async () => {
    stub().on('GET', '/api/v1/fleet', 200, FLEET).on('GET', '/api/v1/gates', 200, [FAILED_GATE]).install();
    renderRoutes(routes, '/fleet');

    // One row per agent: v1 is live, the newest v2 did not pass its gate.
    const card = (await screen.findByText('triage')).closest('tr')!;
    expect(within(card).getByText('FAIL')).toBeInTheDocument();
    expect(within(card).getByTitle(/0\.60 \[0\.45, 0\.74\] · n=40/)).toBeInTheDocument();
    expect(within(card).getByText('v2')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'triage' })).toHaveAttribute('href', '/agents/support/triage');
    expect(within(card).getByRole('link', { name: 'See why: triage' })).toHaveAttribute('href', `/gates/${FAILED_GATE.id}`);
    // The mode of the gateway is in the account panel.
    await userEvent.click(screen.getByRole('button', { name: /^Account/ }));
    expect(await screen.findByText('local-only')).toBeInTheDocument();
  });
});

describe('gate run', () => {
  it('explains a failed gate and lists its checks', async () => {
    stub().on('GET', '/api/v1/gates/7', 200, FAILED_GATE).on('GET', '/api/v1/runs/run-7', 200, RUN).install();
    renderRoutes(routes, '/gates/7');

    expect(await screen.findByText(/Not passed: Accuracy, Against live/)).toBeInTheDocument();
    const check = screen.getByText('sure of at least 70%').closest('tr')!;
    expect(within(check).getByText('FAIL')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Re-run/ })).toBeEnabled();
  });

  it('shows the non-inferiority check and the resolved inputs', async () => {
    const summary = FAILED_GATE.summary!;
    const gate = {
      ...FAILED_GATE,
      summary: {
        ...summary,
        checks: summary.checks.map((check) =>
          check.kind === 'paired' ? { ...check, verdict: 'NOT_ENOUGH_DATA', observed: -0.08, threshold: -0.05, difference: -0.01, n_needed: 140 } : check,
        ),
      },
      resolved: {
        candidate: { name: 'fast', provider: 'ollama', upstream: 'llama3.2:3b', digest: 'sha256:a80c4f17acd55265feec403c7aef86be0c25983ab279d83f3bcd3abbcb5b8b72' },
        baseline: { name: 'llama3.2:3b', provider: 'ollama', upstream: 'llama3.2:3b', digest: 'sha256:a80c4f17acd5' },
        judge: null,
        dataset_sha256: 'd'.repeat(64),
        corpus_sha256: null,
        prompt_ref: 4,
      },
    };
    stub().on('GET', '/api/v1/gates/7', 200, gate).on('GET', '/api/v1/runs/run-7', 200, RUN).install();
    renderRoutes(routes, '/gates/7');

    expect(await screen.findByText('at most 5 points worse')).toBeInTheDocument();
    await userEvent.click(screen.getByText('at most 5 points worse'));
    expect(await screen.findByText('about 140 questions')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('tab', { name: 'Inputs' }));
    const candidate = screen.getByRole('cell', { name: 'Candidate' }).closest('tr')!;
    expect(within(candidate).getByText('llama3.2:3b')).toBeInTheDocument();
    expect(within(candidate).getByText('sha256:a80c4f17acd5')).toBeInTheDocument();
    expect(screen.getByText(/saved prompt version #4/)).toBeInTheDocument();
  });
});
