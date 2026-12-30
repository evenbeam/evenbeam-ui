import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ME } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';
import { FirstGate, ShowGateIntro } from './FirstGate';
import { OwnQuestions } from './OwnQuestions';

const routes = [
  {
    path: '/',
    element: (
      <>
        <FirstGate questions={new OwnQuestions('golden@1', 8, 73, 0.7)} />
        <ShowGateIntro />
      </>
    ),
  },
];

it('explains the gate until the user closes it, and comes back on a click', async () => {
  window.localStorage.clear();
  new FetchStub().on('GET', '/api/v1/me', 200, ME).install();
  const first = renderRoutes(routes, '/');
  expect(screen.getByText('Your questions go to the agent.')).toBeInTheDocument();
  await userEvent.click(await screen.findByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('region')).not.toBeInTheDocument();
  first.unmount();

  renderRoutes(routes, '/');
  await userEvent.click(await screen.findByRole('button', { name: 'What is a gate?' }));
  expect(screen.getByRole('region', { name: 'What is a gate?' })).toBeInTheDocument();
});
