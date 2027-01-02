import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Me } from '../api/types';
import { ImportPage, NewImportPage } from '../pages/ImportPage';
import { ImportsPage } from '../pages/ImportsPage';
import { ME, PROJECTS } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';

const WRITER: Me = { ...ME, permissions: { support: [...ME.permissions.support, 'asset.write'] } };
const RECORD = {
  id: 7,
  project: 'support',
  format: 'langfuse',
  filename: 'traces.json',
  sha256: 'e5'.repeat(32),
  records: 2,
  skipped: 1,
  mapping: null,
  created_by: 'lead',
  created_at: '2026-12-15T10:00:00Z',
  counts: { pending: 0, accepted: 0, rejected: 0 },
};
const DETAIL = {
  ...RECORD,
  paths: ['last_user', 'output', 'metadata.expected'],
  samples: [
    { trace_id: 'lf-1', messages: [{ role: 'user', content: 'Refund on day 3?' }], output: 'yes', metadata: { expected: 'refund' }, source: {} },
    { trace_id: 'lf-2', messages: [{ role: 'user', content: 'Where is my order?' }], output: 'on the way', metadata: {}, source: {} },
  ],
  skipped_records: [{ position: 3, reason: 'the record has no id' }],
};
const MAPPED = { ...DETAIL, mapping: { fields: { text: 'last_user', label: 'metadata.expected' } }, counts: { pending: 2, accepted: 0, rejected: 0 } };
const CANDIDATES = [
  { id: 1, import_id: 7, trace_id: 'lf-1', fields: { text: 'Refund on day 3?', label: 'refund' }, missing: [], status: 'pending', dataset_version_id: null, reviewed_by: null, reviewed_at: null },
  { id: 2, import_id: 7, trace_id: 'lf-2', fields: { text: 'Where is my order?', label: '' }, missing: ['label'], status: 'pending', dataset_version_id: null, reviewed_by: null, reviewed_at: null },
];
const SUITE = { name: 'tickets', suite_hash: 'h', suite: { dataset: { path: 'tickets.jsonl', fields: ['text'], expected_field: 'label' } } };

function stub(): FetchStub {
  return new FetchStub()
    .on('GET', '/api/v1/me', 200, WRITER)
    .on('GET', '/api/v1/projects', 200, PROJECTS)
    .on('GET', '/api/v1/prompts', 200, [])
    .on('GET', '/api/v1/suites', 200, ['tickets'])
    .on('GET', '/api/v1/suites/tickets', 200, SUITE)
    .on('GET', '/api/v1/assets', 200, []);
}

const routes = [
  { path: '/imports', element: <ImportsPage /> },
  { path: '/imports/new', element: <NewImportPage /> },
  { path: '/imports/:id/review', element: <ImportPage /> },
  { path: '/datasets/:id', element: <p>the dataset</p> },
];
const sent = (fetch: FetchStub, part: string, method: string) => fetch.requests.find((request) => request.method === method && request.url.includes(part))!.clone().json();

describe('questions from production', () => {
  beforeEach(() => window.localStorage.clear());

  it('uploads a file and matches the fields', async () => {
    const fetch = stub()
      .on('GET', '/api/v1/imports/7', 200, DETAIL)
      .on('GET', '/api/v1/imports/7/candidates', 200, [])
      .on('POST', '/api/v1/imports', 201, DETAIL)
      .on('PUT', '/api/v1/imports/7/mapping', 200, { ...MAPPED, created: 2, duplicates: 0 });
    fetch.install();
    renderRoutes(routes, '/imports/new');
    await userEvent.upload(await screen.findByLabelText('File'), new File(['[]'], 'traces.json', { type: 'application/json' }));
    await userEvent.click(screen.getByRole('button', { name: /^Next/ }));

    await screen.findByRole('option', { name: 'suite tickets' });
    await userEvent.selectOptions(screen.getByLabelText(/Take the field names/), 'suite:tickets');
    await vi.waitFor(() => expect(screen.getAllByLabelText('Dataset field')[0]).toHaveValue('text'));
    const places = screen.getAllByLabelText('comes from');
    await userEvent.selectOptions(places[0], 'last_user');
    await userEvent.selectOptions(places[1], 'metadata.expected');
    expect(screen.getByText('First record: Refund on day 3?')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /^Next/ }));
    await vi.waitFor(async () => expect(await sent(fetch, '/mapping', 'PUT')).toEqual({ fields: { text: 'last_user', label: 'metadata.expected' } }));
  });

  it('reviews one record at a time, goes on after a break and adds the good ones', async () => {
    const fetch = stub()
      .on('GET', '/api/v1/imports', 200, [{ ...RECORD, mapping: MAPPED.mapping, counts: MAPPED.counts }])
      .on('GET', '/api/v1/imports/7', 200, MAPPED)
      .on('GET', '/api/v1/imports/7/candidates', 200, CANDIDATES)
      .on('PATCH', '/api/v1/candidates/2', 200, { ...CANDIDATES[1], fields: { text: 'Where is my order?', label: 'shipping' }, missing: [] })
      .on('POST', '/api/v1/imports/7/accept', 201, { asset_id: 5, number: 1, accepted: 2 });
    fetch.install();
    const { unmount } = renderRoutes(routes, '/imports');
    await userEvent.click(await screen.findByRole('link', { name: /^Continue/ }));
    expect(await screen.findByLabelText('text')).toHaveValue('Refund on day 3?');
    await userEvent.click(screen.getByRole('button', { name: /Accept and next/ }));
    expect(screen.getByLabelText('text')).toHaveValue('Where is my order?');
    unmount();

    // Another day: the first record is not asked again.
    renderRoutes(routes, '/imports/7/review');
    expect(await screen.findByLabelText('text')).toHaveValue('Where is my order?');
    const accept = screen.getByRole('button', { name: /Accept and next/ });
    expect(accept).toBeDisabled();
    await userEvent.type(screen.getByLabelText('label'), 'shipping');
    await userEvent.click(accept);
    expect(await screen.findByText('You have seen every record.')).toBeInTheDocument();
    expect(await sent(fetch, '/candidates/2', 'PATCH')).toEqual({ fields: { text: 'Where is my order?', label: 'shipping' } });
    await userEvent.click(screen.getByRole('button', { name: /^Next/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Add 2 rows' }));
    expect(await screen.findByText('the dataset')).toBeInTheDocument();
    expect(await sent(fetch, '/accept', 'POST')).toMatchObject({ candidate_ids: [1, 2], new_dataset_name: 'from-production', dataset_id: null });
  });
});
