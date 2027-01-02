import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppShell } from '../layout/AppShell';
import { ME } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';
import { FleetPage } from './FleetPage';
import { HelpPage } from './HelpPage';
import { ObservabilityPage } from './ObservabilityPage';

const STATUS = { executor: 'inline', gateway: { reachable: true, egress_mode: 'local-only', providers: [] }, runs: { waiting: 0, running: 0 } };

const routes = [
  {
    element: <AppShell />,
    children: [
      { path: '/observability', element: <ObservabilityPage /> },
      { path: '/fleet', element: <FleetPage /> },
      { path: '/help/:topic', element: <HelpPage /> },
    ],
  },
];

function stub(): FetchStub {
  return new FetchStub().on('GET', '/api/v1/me', 200, ME).on('GET', '/api/v1/system/status', 200, STATUS);
}

describe('observability', () => {
  it('shows percentiles with n per key and model', async () => {
    stub()
      .on('GET', '/api/v1/observability', 200, {
        platform: true,
        days: 30,
        projects: [{ project: 'support', requests: 12, tokens: 3400 }],
        reachable: true,
        window: 'since the gateway started',
        totals: { n: 100, p50_s: 0.5, p95_s: 1.5, overhead_p95_s: 0.004, queue_wait_p95_s: null, rejected: 3 },
        rows: [{ key: 'support/bot', model: 'llama', n: 100, p50_s: 0.5, p95_s: 1.5, p99_s: 1.9, ttft_p95_s: null, tokens: 1500 }],
        rejections: [{ key: 'ci-runner', reason: 'rate_limit', count: 3 }],
        runs: { waiting: 0, running: 1 },
      })
      .install();
    renderRoutes(routes, '/observability');
    expect((await screen.findAllByText('1.50 s')).length).toBeGreaterThan(0);
    expect(screen.getByText('4.0 ms, p95')).toBeInTheDocument();
    expect(screen.getByText('rate_limit (ci-runner)')).toBeInTheDocument();
    expect(screen.getByText('support/bot')).toBeInTheDocument();
  });

  it('shows a user only the use of their projects', async () => {
    stub()
      .on('GET', '/api/v1/observability', 200, { platform: false, days: 30, projects: [{ project: 'shop', requests: 12, tokens: 3400 }], reachable: true, window: 'x', totals: null, rows: [], rejections: [], runs: null })
      .install();
    renderRoutes(routes, '/observability');
    const row = (await screen.findByText('shop')).closest('tr')!;
    expect(row).toHaveTextContent('shop123.4 k');
    expect(screen.queryByText('The gateway does not answer.')).not.toBeInTheDocument();
    expect(screen.queryByText('Latency by key and model')).not.toBeInTheDocument();
  });

  it('says when the gateway does not answer', async () => {
    stub().on('GET', '/api/v1/observability', 200, { platform: true, days: 30, projects: [], reachable: false, window: 'x', totals: null, rows: [], rejections: [], runs: { waiting: 0, running: 0 } }).install();
    renderRoutes(routes, '/observability');
    expect(await screen.findByText('The gateway does not answer.')).toBeInTheDocument();
  });
});

describe('setup', () => {
  it('names the next step in the header, without a card', async () => {
    stub().on('GET', '/api/v1/agents', 200, []).on('GET', '/api/v1/fleet', 200, []).on('GET', '/api/v1/gates', 200, []).install();
    renderRoutes(routes, '/fleet');
    expect(await screen.findByRole('link', { name: 'next: register an agent' })).toHaveAttribute('href', '/agents');
    expect(screen.queryByText(/Getting started/)).not.toBeInTheDocument();
  });
});

describe('help', () => {
  it('explains the release flow and the terms', async () => {
    stub().install();
    renderRoutes(routes, '/help/words');
    expect(await screen.findByRole('link', { name: 'Why PASS or FAIL' })).toHaveAttribute('href', '/help/pass');
    expect(screen.getByText(/the pessimistic end of the Wilson interval/)).toBeInTheDocument();
  });

  it('lets the reader change the answers and see the verdict', async () => {
    stub().install();
    renderRoutes(routes, '/help/pass');
    // 71 of 75 right clears the limit; five more wrong answers do not.
    expect(await screen.findByText('71 of 75 right')).toBeInTheDocument();
    expect(screen.getByText('PASS')).toBeInTheDocument();
    for (const number of [1, 2, 3, 6, 7]) await userEvent.click(screen.getByRole('button', { name: `Question ${number}` }));
    expect(screen.getByText('66 of 75 right')).toBeInTheDocument();
    expect(screen.getByText('FAIL')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: '10 rows' }));
    expect(screen.getByText('NOT ENOUGH DATA')).toBeInTheDocument();
  });
});
