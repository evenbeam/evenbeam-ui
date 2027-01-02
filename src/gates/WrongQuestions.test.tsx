import { screen } from '@testing-library/react';
import { FAILED_GATE, RUN } from '../test/fixtures';
import { renderRoutes } from '../test/render';
import { WrongQuestions } from './WrongQuestions';

describe('the steps of a gate', () => {
  it('shows where a wrong answer comes from', async () => {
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
    renderRoutes([{ path: '/', element: <WrongQuestions gate={gate} run={{ ...RUN, nodes } as typeof RUN} studio="/studio/flow?agent=support/bot" dataset="/datasets/1?v=1" /> }], '/');

    expect(await screen.findByText('Where the 1 wrong answers broke')).toBeInTheDocument();
    expect(screen.getByText('the right document was not found')).toBeInTheDocument();
    expect(screen.getByText(/The right piece was not found: .shipping fee./)).toBeInTheDocument();
    expect(screen.getByText('Expected: No')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Fix the search step/ })).toHaveAttribute('href', '/studio/flow?agent=support/bot&step=search');
  });
});
