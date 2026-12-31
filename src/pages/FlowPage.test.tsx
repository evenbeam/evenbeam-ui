import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Me } from '../api/types';
import { FlowSteps } from '../gates/FlowSteps';
import { FAILED_GATE, ME, RUN } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';
import { FlowPage } from './FlowPage';

const ENGINEER: Me = { ...ME, permissions: { support: ['agent.read', 'agent.create', 'run.create', 'version.create'] } };
const AGENT = { project: 'support', team: 'support', slug: 'refund-bot', type: 'chat', description: '', owner: null, on_call: '', production: 1, latest: 1 };
const SPEC = {
  model: 'small',
  prompt: { name: 'reply', version: '1', system: '', template: '{question} {short}' },
  params: { temperature: 0, max_tokens: 100 },
  tools: [],
  steps: [{ kind: 'model', name: 'short', model: 'small', system: '', template: '{question}', temperature: 0, max_tokens: 50 }],
};
const VERSION = { ref: 'support/refund-bot@v1', number: 1, label: '', content_hash: 'a'.repeat(64), stage: 'production', spec: SPEC, created_by: 'lead', created_at: '2026-12-29T10:00:00Z', last_gate: 'PASS', can_roll_back: false };
const ANSWER = {
  output: 'Yes.',
  latency_s: 1.4,
  steps: [
    { name: 'short', kind: 'model', output: 'Within 14 days.', latency_s: 0.5 },
    { name: 'reply', kind: 'model', output: 'Yes.', latency_s: 0.9 },
  ],
};
const routes = [
  { path: '/studio/flow', element: <FlowPage /> },
  { path: '/agents/:project/:agent', element: <p>agent page</p> },
];

function stub(me: Me = ENGINEER): FetchStub {
  const fetch = new FetchStub()
    .on('GET', '/api/v1/me', 200, me)
    .on('GET', '/api/v1/models', 200, { models: ['small', 'big'], reachable: true })
    .on('GET', '/api/v1/assets', 200, [])
    .on('GET', '/api/v1/workflows', 200, [])
    .on('GET', '/api/v1/agents', 200, [AGENT])
    .on('GET', '/api/v1/agents/refund-bot/versions', 200, [VERSION])
    .on('POST', '/api/v1/projects/support/try-flow', 200, ANSWER);
  fetch.install();
  return fetch;
}

beforeEach(() => window.sessionStorage.clear());

describe('the flow of an agent', () => {
  it('opens the steps of a version and tries them with one question', async () => {
    const fetch = stub();
    renderRoutes(routes, '/studio/flow?agent=support/refund-bot&v=1');
    expect(await screen.findByText(/from support\/refund-bot@v1/)).toBeInTheDocument();
    expect(screen.getByText('READY')).toBeInTheDocument();

    const trial = screen.getByLabelText('Try');
    await userEvent.type(within(trial).getByLabelText('question'), 'Can I return it?');
    await userEvent.click(within(trial).getByRole('button', { name: 'Try' }));

    expect(await within(trial).findByText('Within 14 days.')).toBeInTheDocument();
    const sent = await fetch.requests.find((request) => request.url.endsWith('/try-flow'))!.clone().json();
    expect(sent.fields).toEqual({ question: 'Can I return it?' });
    expect(sent.flow.steps.map((step: { name: string }) => step.name)).toEqual(['short', 'reply']);
  });

  it('takes the old answer away after a change, and brings a removed step back', async () => {
    stub();
    renderRoutes(routes, '/studio/flow?agent=support/refund-bot&v=1');
    await screen.findByText(/from support\/refund-bot@v1/);
    const trial = screen.getByLabelText('Try');
    await userEvent.type(within(trial).getByLabelText('question'), 'Can I return it?');
    await userEvent.click(within(trial).getByRole('button', { name: 'Try' }));
    await within(trial).findByText('Within 14 days.');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled());

    await userEvent.click(screen.getByRole('button', { name: 'Remove the step reply' }));
    expect(within(trial).queryByText('Within 14 days.')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Undo' })).toBeEnabled());
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(await screen.findByRole('button', { name: 'Remove the step reply' })).toBeInTheDocument();
  });

  it('asks about a field that looks like a typing error, and tells of a newer version', async () => {
    const typed = { ...VERSION, spec: { ...SPEC, steps: null, prompt: { ...SPEC.prompt, template: '{questoin}' } } };
    stub().on('GET', '/api/v1/agents/refund-bot/versions', 200, [typed, { ...VERSION, number: 2, ref: 'support/refund-bot@v2' }]);
    renderRoutes(routes, '/studio/flow?agent=support/refund-bot&v=1');
    expect(await screen.findByText('The flow asks for {questoin}. Did you mean {question}?')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'v2 is newer. Open it' }));
    expect(await screen.findByText(/from support\/refund-bot@v2/)).toBeInTheDocument();
  });

  it('says what is missing and does not save a version before', async () => {
    stub();
    renderRoutes(routes, '/studio/flow');
    expect(await screen.findByText('NOT READY')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save as a version' })).toBeDisabled();
  });

  it('saves the flow as the next version of its agent', async () => {
    const fetch = stub().on('POST', '/api/v1/agents/refund-bot/versions', 201, { ...VERSION, number: 2, ref: 'support/refund-bot@v2', created: true });
    renderRoutes(routes, '/studio/flow?agent=support/refund-bot&v=1');
    await screen.findByText(/from support\/refund-bot@v1/);

    await userEvent.click(screen.getByRole('button', { name: 'Save as a version' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Save as v2' }));

    expect(await screen.findByText('agent page')).toBeInTheDocument();
    const sent = await fetch.requests.find((request) => request.method === 'POST')!.clone().json();
    expect(sent).toMatchObject({ model: 'small', known_version: 1, prompt: { name: 'reply' } });
    expect(sent.steps).toHaveLength(1);
  });

  it('is closed for a viewer', async () => {
    stub(ME);
    renderRoutes(routes, '/studio/flow');
    expect(await screen.findByText('You cannot build agents in this project.')).toBeInTheDocument();
  });
});

describe('the steps of a gate', () => {
  it('shows where a wrong answer comes from', async () => {
    stub();
    const steps = [
      { name: 'search', kind: 'search', n: 40, errors: 0, p95_s: 0.2, wrong_answers: 1, wrong_here: 1 },
      { name: 'reply', kind: 'model', n: 40, errors: 0, p95_s: 1.1, wrong_answers: 1, wrong_here: 0 },
    ];
    const outputs = {
      dataset: { dataset: { items: [{ id: 'q1', fields: { question: 'Shipping?', expected_source: 'shipping fee' }, expected: 'No' }] } },
      answers: {
        predictions: {
          rows: [
            {
              item_id: 'q1',
              rerun: 0,
              output: 'Yes',
              expected: 'No',
              steps: [
                { name: 'search', kind: 'search', output: '14 days', pieces: ['14 days'], latency_s: 0.1, source_found: false },
                { name: 'reply', kind: 'model', output: 'Yes', latency_s: 1 },
              ],
            },
          ],
        },
      },
      match: { scores: { passed: { q1: false } } },
    };
    const types = { dataset: 'dataset_loader', answers: 'agent_flow', match: 'match_scorer' };
    const nodes = Object.entries(types).map(([id, type]) => ({ ...RUN.nodes[0], node_id: id, node_type: type, outputs: outputs[id as keyof typeof outputs] }));
    const gate = { ...FAILED_GATE, summary: { ...FAILED_GATE.summary!, steps } } as typeof FAILED_GATE;
    renderRoutes([{ path: '/', element: <FlowSteps gate={gate} run={{ ...RUN, nodes } as typeof RUN} /> }], '/');

    expect(await screen.findByText('The right document was not in the pieces')).toBeInTheDocument();
    expect(screen.getByText('Expected document: shipping fee')).toBeInTheDocument();
    expect(screen.getByText('Expected: No')).toBeInTheDocument();
  });
});
