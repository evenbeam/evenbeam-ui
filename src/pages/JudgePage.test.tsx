import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import type { Me } from '../api/types';
import { ME } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';
import { JudgePage } from './JudgePage';

const LEAD: Me = { ...ME, permissions: { support: ['agent.read', 'gate.read', 'agent.update'] } };
const STATUS = { executor: 'inline', gateway: { reachable: true, egress_mode: 'local-only', providers: [] }, runs: { waiting: 0, running: 0 } };
const AGENT = { project: 'support', team: 'support', slug: 'refund-bot', type: 'chat', description: '', owner: null, on_call: '', production: null, latest: 1 };

function samples(count: number) {
  return Array.from({ length: count }, (_, index) => ({ item_id: `s${index}`, fields: { question: `ask ${index}` }, expected: 'yes', answer: 'yes' }));
}

function studio(count: number): FetchStub {
  const settings = { suite: 'chat@1', settings: { suite: 'chat' }, suite_rates: {}, suite_p95_max_s: null, required_fields: [], dataset: null, dataset_rows: null, min_rows: 30 };
  return new FetchStub()
    .on('GET', '/api/v1/me', 200, LEAD)
    .on('GET', '/api/v1/system/status', 200, STATUS)
    .on('GET', '/api/v1/models', 200, { models: ['judge'], reachable: true })
    .on('GET', '/api/v1/agents/refund-bot', 200, AGENT)
    .on('GET', '/api/v1/agents/refund-bot/versions', 200, [])
    .on('GET', '/api/v1/agents/refund-bot/gate-settings', 200, settings)
    .on('PUT', '/api/v1/agents/refund-bot/gate-settings', 200, settings)
    .on('GET', '/api/v1/agents/refund-bot/judge/samples', 200, { gate_id: 1, samples: samples(count) });
}

it('takes the marks of the person first, then asks the judge and saves the proof', async () => {
  const stub = studio(5);
  stub.install();
  const answer = globalThis.fetch;
  const asked: string[] = [];
  vi.stubGlobal('fetch', async (input: Request) => {
    if (input.method !== 'POST') return answer(input);
    if (input.url.includes('/estimates')) return new Response(null, { status: 404 });
    const { item_id } = (await input.clone().json()) as { item_id: string };
    asked.push(item_id);
    return new Response(JSON.stringify({ item_id, good: item_id !== 's4', text: 'because' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  });
  renderRoutes([{ path: '/agents/:project/:agent/judge', element: <JudgePage /> }], '/agents/support/refund-bot/judge');

  await userEvent.click(await screen.findByRole('radio', { name: 'judge' }));
  await userEvent.click(screen.getByRole('button', { name: 'Next: Question' }));
  await userEvent.click(screen.getByRole('button', { name: 'Next: Your opinion' }));
  for (let index = 0; index < 5; index += 1) await userEvent.click(screen.getByRole('button', { name: index < 3 ? 'Good answer' : 'Bad answer' }));
  // Nothing was asked while the person marked.
  expect(asked).toEqual([]);

  await userEvent.click(screen.getByRole('button', { name: 'Next: Compare' }));
  // The step itself spends nothing.
  expect(asked).toEqual([]);
  await userEvent.click(screen.getByRole('button', { name: 'Start it' }));
  await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Start it' }));
  expect(await screen.findByText('4 / 5')).toBeInTheDocument();
  expect(asked).toEqual(['s0', 's1', 's2', 's3', 's4']);
  // 4 of 5 alike is enough, but kappa 0.55 is not.
  expect(screen.getByText('0.55')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Next: Limit' })).toBeDisabled();

  await userEvent.click(screen.getByRole('button', { name: 'The judge is right, change my mark' }));
  await userEvent.click(screen.getByRole('button', { name: 'Next: Limit' }));
  await userEvent.click(screen.getByRole('button', { name: 'Use it in the gate' }));
  const put = await vi.waitFor(() => stub.requests.find((request) => request.method === 'PUT')!);
  expect(await put.clone().json()).toMatchObject({
    judge: { model: 'judge', min_ci_lower: 0.7 },
    judge_agreement: { same: 5, total: 5, good: 4, missed: 0, model: 'judge' },
  });
});
