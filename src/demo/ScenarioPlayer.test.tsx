import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { ME_KEY } from '../auth/session';
import { ScenarioPlayer } from './ScenarioPlayer';
import { SCENARIOS } from './scenarios';

/** As the app does: no session, no page. */
function App() {
  const me = useQuery({ queryKey: ME_KEY, queryFn: () => new Promise((resolve) => setTimeout(() => resolve({ username: 'lena' }), 20)) });
  return me.data ? <ScenarioPlayer onClose={() => undefined} /> : <p>Checking your session</p>;
}

describe('the scenarios of the demo', () => {
  it.each(SCENARIOS.map((scenario, index) => [scenario.title, index] as const))('opens the recorded run "%s"', async (title, index) => {
    render(
      <MemoryRouter>
        <QueryClientProvider client={new QueryClient()}>
          <App />
        </QueryClientProvider>
      </MemoryRouter>,
    );
    await userEvent.click(await screen.findByText('Watch a run that really happened'));
    await userEvent.click(screen.getAllByRole('listitem')[index].querySelector('button')!);
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(screen.getByRole('heading', { name: title })).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent(SCENARIOS[index].steps[0].say);
  });
});
