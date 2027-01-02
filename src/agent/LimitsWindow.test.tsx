import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Agent } from '../api/types';
import { ME } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';
import { LimitsWindow } from './LimitsWindow';
import type { GateSettingsView } from '../api/types';

const AGENT: Agent = { project: 'support', team: 'support', slug: 'refund-bot', type: 'chat', description: '', owner: null, on_call: '', production: null, latest: 1 };
const SETTINGS = '/api/v1/agents/refund-bot/gate-settings';
const VIEW = {
  suite: 'chat@1',
  settings: { suite: '', dataset_version_id: null, rates: {}, p95_max_s: null },
  suite_rates: { match: 0.6 },
  suite_p95_max_s: 30,
  required_fields: ['question', 'label'],
  dataset: null,
  dataset_rows: null,
  min_rows: 30,
};
const SUITE = {
  name: 'chat',
  suite_hash: 'h',
  suite: {
    name: 'chat',
    version: '1',
    description: '',
    dataset: { path: 'suites/chat.jsonl', expected_field: 'label', fields: ['question'] },
    reruns: 1,
    concurrency: 4,
    checks: { match: { min_ci_lower: 0.6 }, latency: { p95_max_s: 30 } },
    min_n: { rate: 30, latency: 20, paired: 30 },
  },
};

function stub(me = ME): FetchStub {
  return new FetchStub()
    .on('GET', '/api/v1/me', 200, me)
    .on('GET', SETTINGS, 200, VIEW)
    .on('GET', '/api/v1/suites', 200, ['chat'])
    .on('GET', '/api/v1/suites/chat', 200, SUITE)
    .on('GET', '/api/v1/assets', 200, []);
}

describe('gate settings', () => {
  it('shows the suite thresholds and sends only the values that are set', async () => {
    const lead = { ...ME, permissions: { support: [...ME.permissions.support, 'agent.update'] } };
    const fetch = stub(lead).on('PUT', SETTINGS, 200, { ...VIEW, settings: { ...VIEW.settings, suite: 'chat', rates: { match: 0.8 } } });
    fetch.install();
    renderRoutes([{ path: '/', element: <LimitsWindow agent={AGENT} view={VIEW as unknown as GateSettingsView} onClose={() => undefined} /> }], '/');

    const match = await screen.findByLabelText('Accuracy, at least');
    expect(screen.getByText('Suite: 0.6')).toBeInTheDocument();
    await userEvent.type(match, '0.8');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText(/Gate settings saved/)).toBeInTheDocument();
    const request = fetch.requests.find((item) => item.method === 'PUT')!;
    expect(await request.clone().json()).toEqual({ suite: 'chat', dataset_version_id: null, rates: { match: 0.8 }, p95_max_s: null });
  });

  it('does not send a value below the suite threshold', async () => {
    const lead = { ...ME, permissions: { support: [...ME.permissions.support, 'agent.update'] } };
    const fetch = stub(lead);
    fetch.install();
    renderRoutes([{ path: '/', element: <LimitsWindow agent={AGENT} view={VIEW as unknown as GateSettingsView} onClose={() => undefined} /> }], '/');

    const match = await screen.findByLabelText('Accuracy, at least');
    await userEvent.type(match, '0.5');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(match).toBeInvalid();
    expect(fetch.requests.some((item) => item.method === 'PUT')).toBe(false);
  });
});
