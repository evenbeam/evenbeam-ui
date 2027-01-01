import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Me } from '../api/types';
import { AssetPage } from '../pages/AssetPage';
import { DatasetsPage } from '../pages/DatasetsPage';
import { EditRowsRoute } from '../pages/DataRoutes';
import { NewAssetPage } from '../pages/NewAssetPage';
import { ME, PROJECTS } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';

const WRITER: Me = { ...ME, permissions: { support: [...ME.permissions.support, 'asset.write', 'agent.update'] } };
const VERSION = {
  id: 11,
  number: 1,
  sha256: 'a1'.repeat(32),
  media_type: 'jsonl',
  size_bytes: 80,
  rows: 2,
  fields: ['question', 'label'],
  note: '',
  created_by: 'lead',
  created_at: '2026-12-08T10:00:00Z',
  used_by: ['support/refund-bot'],
};
const GOLDEN = { id: 3, project: 'support', kind: 'dataset', name: 'refund-golden', description: '', created_at: '2026-12-08T10:00:00Z', latest: VERSION, versions: 1, official: null };
const ROWS = [
  { question: 'Refund after 10 days?', label: 'yes' },
  { question: 'Refund after 90 days?', label: 'yes' },
];
const routes = [
  { path: '/datasets', element: <DatasetsPage /> },
  { path: '/datasets/new', element: <NewAssetPage kind="dataset" /> },
  { path: '/datasets/:id', element: <AssetPage kind="dataset" /> },
  { path: '/datasets/:id/edit', element: <EditRowsRoute /> },
  { path: '/documents/new', element: <NewAssetPage kind="corpus" /> },
  { path: '/documents/:id', element: <p>the document</p> },
  { path: '/agents/:project/:agent', element: <p>the agent page</p> },
];

function stub(me: Me = WRITER): FetchStub {
  return new FetchStub()
    .on('GET', '/api/v1/me', 200, me)
    .on('GET', '/api/v1/projects', 200, PROJECTS)
    .on('GET', '/api/v1/agents', 200, [])
    .on('GET', '/api/v1/prompts', 200, [])
    .on('GET', '/api/v1/assets', 200, [GOLDEN])
    .on('GET', '/api/v1/assets/3', 200, { ...GOLDEN, history: [VERSION] })
    .on('GET', '/api/v1/assets/3/versions/1/rows', 200, { number: 1, total: 2, offset: 0, rows: ROWS });
}
const body = (fetch: FetchStub, method: string) => fetch.requests.find((request) => request.method === method)!.clone().json();
const choose = async (name: string) => userEvent.upload(await screen.findByLabelText('File'), new File(['{}'], name));
const next = () => userEvent.click(screen.getByRole('button', { name: /^Next/ }));

describe('datasets', () => {
  it('opens a dataset from the list and finds a row', async () => {
    stub().install();
    renderRoutes(routes, '/datasets');
    await userEvent.click(await screen.findByRole('link', { name: /refund-golden/ }));
    expect(await screen.findByText('Refund after 10 days?')).toBeInTheDocument();
    await userEvent.type(screen.getByRole('searchbox'), '90 days');
    expect(screen.queryByText('Refund after 10 days?')).not.toBeInTheDocument();
    expect(screen.getByText('Refund after 90 days?')).toBeInTheDocument();
  });

  it('saves the changed rows as a new version', async () => {
    const fetch = stub().on('POST', '/api/v1/assets/3/rows', 201, { ...VERSION, id: 12, number: 2, rows: 1, created: true });
    fetch.install();
    renderRoutes(routes, '/datasets/3/edit?v=1');
    await userEvent.click(await screen.findByRole('button', { name: 'Remove row 2' }));
    await userEvent.type(screen.getByLabelText('What changed and why'), 'a wrong row');
    await userEvent.click(screen.getByRole('button', { name: 'Save as version 2' }));
    await vi.waitFor(async () => expect(await body(fetch, 'POST')).toEqual({ rows: [ROWS[0]], note: 'a wrong row', known_version: 1 }));
  });

  it('a user without the right sees the rows only', async () => {
    stub(ME).install();
    renderRoutes(routes, '/datasets/3');
    expect(await screen.findByText('Refund after 10 days?')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Edit row/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add a row' })).not.toBeInTheDocument();
  });
});

describe('a new dataset', () => {
  const CHECK = { rows: 2, fields: ['question', 'label'], sample: ROWS, characters: null, text: null };
  const settings = { suite: 'chat@1', settings: { suite: 'chat', rates: {} }, suite_rates: {}, suite_p95_max_s: null, required_fields: ['question', 'label'], dataset: null, dataset_rows: null, dataset_samples: null, counts_lines: false, strictest: 0.8, min_rows: 30 };

  it('shows the rows before it saves, and names the dataset after the file', async () => {
    const fetch = stub()
      .on('POST', '/api/v1/assets/check', 200, CHECK)
      .on('POST', '/api/v1/assets', 201, { ...GOLDEN, history: [VERSION] });
    fetch.install();
    renderRoutes(routes, '/datasets/new');
    await choose('İade Soruları.jsonl');
    await next();
    expect(await screen.findByText('2 rows read. Fields: question, label.')).toBeInTheDocument();
    expect(screen.getByText('Refund after 90 days?')).toBeInTheDocument();
    expect(fetch.requests.filter((request) => request.method === 'POST')).toHaveLength(1);
    await next();
    expect(screen.getByLabelText('Name')).toHaveValue('iade-sorulari');
    await userEvent.click(screen.getByRole('button', { name: 'Create dataset' }));
    expect(await screen.findByRole('heading', { name: 'refund-golden' })).toBeInTheDocument();
  });

  it('a file with a mistake stays on the first step', async () => {
    stub().on('POST', '/api/v1/assets/check', 422, { error: { code: 'invalid_dataset', message: 'Line 2 is not JSON.' } }).install();
    renderRoutes(routes, '/datasets/new');
    await choose('a.jsonl');
    await next();
    expect(await screen.findByText(/Line 2 is not JSON/)).toBeInTheDocument();
    expect(screen.getByLabelText('File')).toBeInTheDocument();
  });

  it('from an agent page: the agent takes the questions, and the user goes back', async () => {
    const fetch = stub()
      .on('POST', '/api/v1/assets/check', 200, CHECK)
      .on('POST', '/api/v1/assets', 201, { ...GOLDEN, name: 'refunds', history: [VERSION] })
      .on('GET', '/api/v1/agents/refund-bot/gate-settings', 200, settings)
      .on('PUT', '/api/v1/agents/refund-bot/gate-settings', 200, { ...settings, dataset: 'refunds@1' });
    fetch.install();
    renderRoutes(routes, '/datasets/new?project=support&for=support/refund-bot');
    await choose('refunds.jsonl');
    expect(await screen.findByText(/Each row needs question, label/)).toBeInTheDocument();
    await next();
    await screen.findByText(/2 rows read/);
    await next();
    await userEvent.click(screen.getByRole('button', { name: 'Create dataset' }));
    expect(await screen.findByText('the agent page')).toBeInTheDocument();
    expect(await body(fetch, 'PUT')).toMatchObject({ dataset: 'refunds', dataset_version_id: null });
  });

  it('a document shows its text before it is saved', async () => {
    stub()
      .on('POST', '/api/v1/assets/check', 200, { rows: null, fields: [], sample: [], characters: 27, text: 'A return needs the invoice.' })
      .install();
    renderRoutes(routes, '/documents/new');
    await choose('rules.pdf');
    await next();
    expect(await screen.findByText('A return needs the invoice.')).toBeInTheDocument();
    await next();
    expect(within(screen.getByRole('form')).getByLabelText('Name')).toHaveValue('rules');
  });
});
