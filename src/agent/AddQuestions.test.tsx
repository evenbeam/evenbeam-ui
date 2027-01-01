import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Agent } from '../api/types';
import { ME } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';
import { AddQuestions } from './AddQuestions';
import type { OwnQuestions } from './OwnQuestions';

const AGENT = { project: 'support', slug: 'refund-bot', type: 'chat' } as Agent;
const QUESTIONS = { rows: 20, least: 73, dataset: 'golden@2' } as OwnQuestions;

describe('add questions', () => {
  const open = (imports: unknown[], asset: number | null) => {
    new FetchStub().on('GET', '/api/v1/me', 200, ME).on('GET', '/api/v1/imports', 200, imports).install();
    return renderRoutes(
      [
        { path: '/', element: <AddQuestions agent={AGENT} questions={QUESTIONS} asset={asset} onOther={() => undefined} onClose={() => undefined} /> },
        { path: '*', element: <p>next page</p> },
      ],
      '/',
    );
  };

  it('opens a new row of the dataset of the agent', async () => {
    const { router } = open([], 4);
    await userEvent.click(await screen.findByRole('radio', { name: /By hand/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('next page')).toBeInTheDocument();
    expect(router.state.location.pathname + router.state.location.search).toContain('/datasets/4?add=1');
  });

  it('offers no rows by hand when the agent has no dataset yet', async () => {
    open([], null);
    expect(await screen.findByRole('radio', { name: /From a file/ })).toBeChecked();
    expect(screen.queryByRole('radio', { name: /By hand/ })).not.toBeInTheDocument();
  });
});
