import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { keys } from '../api/queries';
import { ME } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';
import { RunComparePage } from './RunComparePage';
import { RunsPage } from './RunsPage';

const RUN = (id: string, version: string | null, seconds = 30) => ({
  id,
  workflow_name: 'triage',
  status: 'succeeded',
  created_at: '2026-12-09T10:00:00Z',
  finished_at: new Date(Date.parse('2026-12-09T10:00:00Z') + seconds * 1000).toISOString(),
  workflow_id: version ? 3 : null,
  workflow_version: version,
});
const SAVED = {
  id: 3,
  project: 'personal',
  name: 'triage',
  description: '',
  created_at: '2026-12-09T09:00:00Z',
  latest: { id: 12, number: 2, content_hash: 'h', nodes: 3, note: 'more rows', created_by: 'admin', created_at: '2026-12-09T09:30:00Z' },
  versions: 2,
};
const routes = [
  { path: '/runs', element: <RunsPage /> },
  { path: '/runs/compare', element: <RunComparePage /> },
];

function stub(): FetchStub {
  return new FetchStub().on('GET', '/api/v1/me', 200, ME).on('GET', '/api/v1/workflows', 200, [SAVED]);
}

describe('runs', () => {
  it('lists runs with their saved version and compares two of them', async () => {
    stub()
      .on('GET', '/api/v1/runs', 200, [RUN('aaaaaaaa11', 'triage@v2'), RUN('bbbbbbbb22', 'triage@v1'), RUN('cccccccc33', null)])
      .install();
    const { router } = renderRoutes(routes, '/runs');

    const row = (await screen.findByText('triage v2')).closest('tr')!;
    expect(within(row).getByText('30 s')).toBeInTheDocument();
    expect(within(row).getByRole('link', { name: 'Open run aaaaaaaa in Studio' })).toHaveAttribute('href', '/studio?run=aaaaaaaa11');
    expect(screen.getByText(/not saved/)).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText('Choose run aaaaaaaa'));
    expect(screen.getByRole('button', { name: 'Compare' })).toBeDisabled();
    await userEvent.click(screen.getByLabelText('Choose run bbbbbbbb'));
    await userEvent.click(screen.getByRole('button', { name: 'Compare' }));

    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/runs/compare'));
  });

  it('shows what the gate decided, not only that the run ended', async () => {
    stub()
      .on('GET', '/api/v1/runs', 200, [{ ...RUN('aaaaaaaa11', null), verdict: 'FAIL', gate_id: 9 }, RUN('bbbbbbbb22', null)])
      .install();
    renderRoutes(routes, '/runs');

    const card = (await screen.findByText('FAIL')).closest('tr')!;
    await userEvent.click(within(card).getByRole('button', { name: 'More for run aaaaaaaa' }));
    expect(screen.getByRole('menuitem', { name: 'Open gate #9' })).toBeInTheDocument();
    expect(screen.getByText('DONE')).toBeInTheDocument();
  });

  it('filters by saved workflow', async () => {
    const fetch = stub().on('GET', '/api/v1/runs', 200, []);
    fetch.install();
    renderRoutes(routes, '/runs?workflow=3');

    expect(await screen.findByText('No runs yet.')).toBeInTheDocument();
    const listed = fetch.requests.find((request) => new URL(request.url).pathname === '/api/v1/runs')!;
    expect(new URL(listed.url).searchParams.get('workflow_id')).toBe('3');
  });
});

describe('list of runs', () => {
  it('follows a run until it ends', async () => {
    const fetch = stub().on('GET', '/api/v1/runs', 200, [{ ...RUN('aaaaaaaa11', 'triage@v2'), status: 'running', finished_at: null, answered: 45, total: 80, started_from: 'support/triage@v2' }]);
    fetch.install();
    renderRoutes(routes, '/runs');

    expect(await screen.findByText('45 of 80')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'try of triage@v2' })).toHaveAttribute('href', '/agents/support/triage?v=2');
    fetch.on('GET', '/api/v1/runs', 200, [RUN('aaaaaaaa11', 'triage@v2')]);
    expect(await screen.findByText('DONE', undefined, { timeout: 5_000 })).toBeInTheDocument();
  });

  it('does not share the cache of Studio, which asks for one run', () => {
    expect(keys.runs(3, 0, 1)).not.toEqual(keys.runs(3, 0, 24));
  });
});

describe('run comparison', () => {
  it('shows the settings that differ and the results with their change', async () => {
    stub()
      .on('GET', '/api/v1/runs/compare', 200, {
        a: RUN('aaaaaaaa11', 'triage@v1', 60),
        b: RUN('bbbbbbbb22', 'triage@v2', 30),
        duration_s: [60, 30],
        settings: [{ node_id: 'gen', field: 'temperature', a: 0, b: 0.2 }],
        only_a: [],
        only_b: ['judge'],
        metrics: [
          {
            node_id: 'score',
            metric: 'rate · match',
            a: { value: 0.725, lower: 0.57, upper: 0.84, n: 40 },
            b: { value: 0.9, lower: 0.77, upper: 0.96, n: 40 },
          },
          { node_id: 'latency', metric: 'latency p95 s', a: { value: 1.3, n: 40 }, b: { value: 1.8, n: 40 } },
          { node_id: 'gate', metric: 'verdict', a: { text: 'FAIL' }, b: { text: 'PASS' } },
        ],
      })
      .install();
    renderRoutes(routes, '/runs/compare?a=aaaaaaaa11&b=bbbbbbbb22');

    const setting = (await screen.findByText('temperature')).closest('tr')!;
    expect(within(setting).getByText('0.2')).toBeInTheDocument();
    expect(screen.getByText('judge')).toBeInTheDocument();
    const rate = screen.getByText('Accuracy').closest('tr')!;
    expect(within(rate).getByText(/17 points|18 points/)).toHaveClass('text-pass');
    // A longer p95 is worse.
    expect(screen.getByText('+0.50 s')).toHaveClass('text-fail');
    expect(screen.getByText('changed')).toBeInTheDocument();
  });
});
