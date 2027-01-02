import { render, screen, within } from '@testing-library/react';
import { EstimateView } from '../spend/EstimateView';
import { HourBars } from './HourBars';
import { NightStrip } from './NightStrip';

const NIGHT = { started_at: '2027-01-01T00:00:00Z', reason: '', gate_id: null, verdict: null };

describe('the strip of checks', () => {
  it('says the result of each check, not only its colour', () => {
    render(
      <NightStrip
        nights={[
          { ...NIGHT, night_id: 1, outcome: 'skipped' },
          { ...NIGHT, night_id: 2, outcome: 'ran', verdict: 'FAIL' },
          { ...NIGHT, night_id: 3, outcome: 'error' },
        ]}
      />,
    );
    const checks = within(screen.getByRole('list', { name: 'Last checks' })).getAllByRole('listitem');
    expect(checks.map((check) => check.textContent?.split(': ').at(-1))).toEqual(['nothing changed', 'FAIL', 'could not start']);
  });
});

describe('the requests by hour', () => {
  const hours = Array.from({ length: 24 }, (_, at) => ({ at: new Date(Date.UTC(2027, 0, 1, at)).toISOString(), requests: at === 14 ? 120 : 1, tokens: 10 }));

  it('names the busiest hour', () => {
    render(<HourBars hours={hours} />);
    expect(screen.getByText(/^most at .*: 120$/)).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(24);
  });

  it('shows nothing without a request', () => {
    const { container } = render(<HourBars hours={hours.map((hour) => ({ ...hour, requests: 0 }))} />);
    expect(container).toBeEmptyDOMElement();
  });
});

it('tells that a model is not in memory', () => {
  const model = { model: 'llama3.2:3b', provider: 'ollama', calls: 1, prompt_tokens: 1, completion_tokens: 1, most_tokens: 2, cost: null };
  const estimate = { calls: 1, tokens: 2, most_tokens: 2, cost: null, tokens_left: null };
  const { rerender } = render(<EstimateView estimate={{ ...estimate, models: [{ ...model, asleep: true }] }} />);
  expect(screen.getByText(/^llama3.2:3b is not in memory/)).toBeInTheDocument();
  rerender(<EstimateView estimate={{ ...estimate, models: [{ ...model, asleep: null }] }} />);
  expect(screen.queryByText(/not in memory/)).toBeNull();
});
