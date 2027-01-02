import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Me } from '../api/types';
import { PromptPage } from '../pages/PromptPage';
import { PromptsPage } from '../pages/PromptsPage';
import { WritePromptPage } from '../pages/WritePromptPage';
import { ME, PROJECTS } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';

const WRITER: Me = { ...ME, permissions: { support: [...ME.permissions.support, 'asset.write'] } };
const V1 = { number: 1, system: 'Be brief.', template: '{question}', variables: ['question'], content_hash: 'h1', note: '', created_by: 'lead', created_at: '2026-12-06T10:00:00Z', used_by: ['support/refund-bot@v1'], uses: [{ ref: 'support/refund-bot@v1', stage: 'production', verdict: 'PASS' }] };
const V2 = { ...V1, number: 2, template: 'Answer: {question}', content_hash: 'h2', note: 'shorter', used_by: [], uses: [] };
const PROMPT = { id: 5, project: 'support', name: 'refund-answer', description: '', created_at: '2026-12-06T10:00:00Z', latest: V2, versions: 2, uses: V1.uses };
const routes = [
  { path: '/prompts', element: <PromptsPage /> },
  { path: '/prompts/new', element: <WritePromptPage /> },
  { path: '/prompts/:id', element: <PromptPage /> },
  { path: '/prompts/:id/new', element: <WritePromptPage /> },
];

function stub(prompts: unknown[] = [PROMPT]): FetchStub {
  return new FetchStub()
    .on('GET', '/api/v1/me', 200, WRITER)
    .on('GET', '/api/v1/projects', 200, PROJECTS)
    .on('GET', '/api/v1/assets', 200, [])
    .on('GET', '/api/v1/models', 200, { models: ['small'], reachable: true })
    .on('GET', '/api/v1/prompts', 200, prompts)
    .on('GET', '/api/v1/prompts/5', 200, { ...PROMPT, history: [V2, V1] });
}

describe('prompts', () => {
  beforeEach(() => window.localStorage.clear());

  it('finds a prompt by a word of its text and says where it is used', async () => {
    stub([PROMPT, { ...PROMPT, id: 6, name: 'other', latest: { ...V1, system: 'Translate.' }, uses: [] }]).install();
    renderRoutes(routes, '/prompts');
    await userEvent.type(await screen.findByRole('searchbox'), 'translate');
    expect(screen.queryByText('refund-answer')).not.toBeInTheDocument();
    await userEvent.clear(screen.getByRole('searchbox'));
    const row = screen.getByText('refund-answer').closest('tr')!;
    expect(row).toHaveTextContent('refund-bot@v1');
  });

  it('shows the versions and marks what differs', async () => {
    stub().install();
    renderRoutes(routes, '/prompts/5');
    // The newest version shows first; a click on another one shows that.
    expect(await screen.findByRole('button', { name: 'v2' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('not used yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'refund-bot@v1' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Changes from v1' }));
    expect(screen.getByLabelText('new line').parentElement).toHaveTextContent('Answer: {question}');
    await userEvent.click(screen.getByRole('button', { name: 'v1' }));
    expect(screen.getByRole('heading', { name: 'Version 1' })).toBeInTheDocument();
  });

  it('tries a new version, then saves it', async () => {
    const fetch = stub()
      .on('POST', '/api/v1/projects/support/try-flow', 200, { output: 'yes', latency_s: 1, error: null, ttft_s: null, steps: [] })
      .on('POST', '/api/v1/prompts/5/versions', 201, { ...V2, number: 3, created: true });
    fetch.install();
    renderRoutes(routes, '/prompts/5/new?project=support');
    const template = await screen.findByLabelText('Template');
    // The same text is no new version.
    expect(screen.getByRole('button', { name: 'Save version 3' })).toBeDisabled();
    await userEvent.type(template, ' Cite the policy.');
    await screen.findByRole('option', { name: 'small' });
    await userEvent.selectOptions(screen.getByLabelText('Model'), 'small');
    await userEvent.type(screen.getByLabelText('Question'), 'Refund?');
    await userEvent.click(screen.getByRole('button', { name: /Ask the model/ }));
    expect(await screen.findByText('yes')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save version 3' }));
    await userEvent.type(screen.getByLabelText('What changed and why'), 'cites');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('refund-answer v3 saved.')).toBeInTheDocument();
    const sent = fetch.requests.find((request) => request.url.includes('/prompts/5/versions'))!;
    expect(await sent.clone().json()).toMatchObject({ template: 'Answer: {question} Cite the policy.', note: 'cites', known_version: 2 });
  });

  it('refuses a name that is taken', async () => {
    stub().install();
    renderRoutes(routes, '/prompts/new?project=support');
    await userEvent.type(await screen.findByLabelText('System prompt'), 'Hi');
    await userEvent.type(screen.getByLabelText('Template'), ' Be kind.');
    await userEvent.click(screen.getByRole('button', { name: 'Save prompt' }));
    await userEvent.type(screen.getByLabelText('Name'), 'refund-answer');
    expect(screen.getByText(/There is a prompt with this name/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });
});
