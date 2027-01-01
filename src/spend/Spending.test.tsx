import { fireEvent, screen, waitFor } from '@testing-library/react';
import { FetchStub, renderRoutes } from '../test/render';
import { PersonTokensPage } from './PersonTokensPage';
import { SpendButton } from './SpendButton';

const ESTIMATE = { calls: 75, tokens: 9000, most_tokens: 40_000, cost: null, models: [{ model: 'llama3.2:3b', provider: 'ollama', calls: 75, prompt_tokens: 8000, completion_tokens: 1000, most_tokens: 40_000, cost: null }], tokens_left: 20_000 };

describe('SpendButton', () => {
  const open = (estimate: object) => {
    const spent = vi.fn();
    new FetchStub().on('POST', '/api/v1/estimates', 200, estimate).install();
    renderRoutes([{ path: '/', element: <SpendButton project="support" title="Run gate" work={() => ({ gate: { agent: 'a', version: 1 } })} onSpend={spent}>Go</SpendButton> }], '/');
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    return spent;
  };

  it('shows the tokens first and starts only after a yes', async () => {
    const spent = open(ESTIMATE);
    expect(await screen.findByText('about 9,000')).toBeInTheDocument();
    expect(screen.getByText(/this takes 45% of them/)).toBeInTheDocument();
    expect(spent).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Start it' }));
    expect(spent).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByText('about 9,000')).not.toBeInTheDocument());
  });

  it('does not start without tokens', async () => {
    open({ ...ESTIMATE, tokens_left: 0 });
    expect(await screen.findByText(/no tokens left today/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start it' })).toBeDisabled();
  });
});

describe('Tokens by model', () => {
  const LIMIT = { tokens_per_person: 15_000, tokens_for_all: 75_000, instead: null, people: { lena: 25_000 }, projects: {} };
  const REPORT = {
    day: '2027-01-01',
    hours: [],
    models: [
      { model: 'small', requests_today: 40, tokens_today: 30_000, people: { ali: 20_000, '': 10_000 }, limit: null },
      { model: 'big', requests_today: 9, tokens_today: 10_000, people: { ali: 4000, lena: 6000 }, limit: LIMIT },
    ],
  };
  const open = () => {
    const stub = new FetchStub()
      .on('GET', '/api/v1/admin/model-tokens', 200, REPORT)
      .on('PUT', '/api/v1/admin/model-tokens', 200, REPORT)
      .on('GET', '/api/v1/models', 200, { models: ['small', 'big'], reachable: true })
      .on('GET', '/api/v1/admin/person-tokens', 200, { tokens_per_day: null, people: [{ username: 'ali', display_name: '', own: null, tokens_today: 0 }] })
      .on('GET', '/api/v1/projects', 200, []);
    stub.install();
    renderRoutes([{ path: '/tokens', element: <PersonTokensPage /> }], '/tokens?by=model');
    return stub;
  };

  it('shows what is left for everybody and for one person', async () => {
    open();
    expect(await screen.findByText('40,000 tokens today')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Left of big' })).toHaveAttribute('aria-valuenow', '87');
    expect(screen.getByRole('progressbar', { name: 'Left of big, lena' })).toHaveAttribute('aria-valuenow', '76');
    expect(screen.getByText(/Nobody/)).toBeInTheDocument();
  });

  it('keeps the own limits of people when a number changes', async () => {
    const stub = open();
    fireEvent.click(await screen.findByRole('button', { name: 'Change the limit of big' }));
    fireEvent.change(screen.getByLabelText(/For each person, a day/), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save the limit' }));
    await waitFor(() => expect(stub.requests.some((request) => request.method === 'PUT')).toBe(true));
    const sent = stub.requests.find((request) => request.method === 'PUT')!;
    expect(await sent.json()).toEqual({ model: 'big', ...LIMIT, tokens_per_person: null });
  });
});
