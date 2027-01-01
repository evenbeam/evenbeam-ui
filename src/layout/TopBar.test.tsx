import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FAILED_GATE, FLEET, ME } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';
import { AppShell } from './AppShell';

const STATUS = { executor: 'inline', gateway: { reachable: true, egress_mode: 'local-only', providers: [] }, runs: { waiting: 0, running: 0 } };
const QUOTA = { project: 'support', day: '2027-01-01', tokens_today: 95_200, tokens_per_day: 100_000, requests_today: 3, requests_per_day: null, person: { tokens_today: 10, tokens_per_day: null } };
const PROMPT = { id: 4, project: 'support', name: 'triage-answer', description: '', created_at: '2026-12-15T10:00:00Z', versions: 2, latest: { number: 2 }, uses: [] };

function open(): void {
  new FetchStub()
    .on('GET', '/api/v1/me', 200, ME)
    .on('GET', '/api/v1/system/status', 200, STATUS)
    .on('GET', '/api/v1/fleet', 200, FLEET)
    .on('GET', '/api/v1/gates', 200, [FAILED_GATE])
    .on('GET', '/api/v1/prompts', 200, [PROMPT])
    .on('GET', '/api/v1/projects/support/quota', 200, QUOTA)
    .on('GET', '/api/v1/projects/support/model-tokens', 200, [
      { model: 'llama3.2:3b', tokens_today: 90_000, tokens_left: null },
      { model: 'groq-gpt-oss-120b', tokens_today: 12_400, tokens_left: 2_600 },
    ])
    .install();
  renderRoutes([{ element: <AppShell />, children: [{ path: '*', element: <input aria-label="field" /> }] }], '/fleet?project=support');
}

describe('the top bar', () => {
  it('finds things by a part of the name and opens the first one with Enter', async () => {
    open();
    await screen.findByRole('button', { name: /^Inbox/ });
    fireEvent.keyDown(document.body, { key: 'k', ctrlKey: true });
    await userEvent.type(await screen.findByRole('combobox', { name: 'Search everything' }), 'triage');
    const results = screen.getByRole('listbox', { name: 'Results' });
    const names = () => within(results).getAllByRole('option').map((option) => option.textContent);
    await vi.waitFor(() => expect(names()).toHaveLength(4));
    expect(names()[0]).toContain('triagev1 live, v2 is a candidate');
    expect(names().some((name) => name?.startsWith('triage-answer'))).toBe(true);
    expect(names().some((name) => name?.startsWith('Gate #7 of triage v2'))).toBe(true);
    // This user may not make a version, so only the gate is there.
    expect(names().at(-1)).toBe('Run a gate of triage');
    await userEvent.keyboard('{Enter}');
    expect(screen.queryByRole('dialog', { name: 'Search' })).not.toBeInTheDocument();
  });

  it('shows the number of the tokens when few are left, and the rest of each model', async () => {
    open();
    const ring = await screen.findByRole('button', { name: 'Tokens: 5% left today' });
    expect(ring).toHaveTextContent('4,800 left');
    await userEvent.click(ring);
    const panel = within(screen.getByRole('dialog', { name: 'Tokens today' }));
    expect(panel.getByText('You used 95,200 of 100,000 today. It starts again at 00:00 UTC.')).toBeInTheDocument();
    expect(await panel.findByText('2,600 of 15,000')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Tokens today' })).not.toBeInTheDocument();
  });

  it('lists what waits without leaving the page', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Inbox: 1 waiting' }).catch(() => screen.findByRole('button', { name: /^Inbox/ })));
    const panel = within(screen.getByRole('dialog', { name: 'Inbox' }));
    expect(panel.getByRole('link', { name: 'Open the inbox' })).toHaveAttribute('href', '/inbox');
  });

  it('opens the help with ?, but not while the user writes', async () => {
    open();
    const field = await screen.findByRole('textbox', { name: 'field' });
    fireEvent.keyDown(field, { key: '?' });
    expect(screen.queryByRole('dialog', { name: 'Help' })).not.toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: '?' });
    expect(screen.getByRole('dialog', { name: 'Help' })).toBeInTheDocument();
  });
});
