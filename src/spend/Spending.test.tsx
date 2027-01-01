import { fireEvent, screen, waitFor } from '@testing-library/react';
import { FetchStub, renderRoutes } from '../test/render';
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
