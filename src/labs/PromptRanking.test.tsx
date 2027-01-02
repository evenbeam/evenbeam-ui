import { render, screen } from '@testing-library/react';
import { PromptRanking, type Scored } from './PromptRanking';

const scored = (label: string, rate: number): Scored => ({ key: label, label, rate, p95: 1, answers: [] });

describe('the order of the prompts', () => {
  it('has the best one first and says when luck can explain it', () => {
    render(<PromptRanking scored={[scored('old', 0.8), scored('new', 0.9)]} questions={10} />);
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('new');
    expect(screen.getByText('The first two are close. With 10 questions the difference can be luck.')).toBeInTheDocument();
  });

  it('says so when the difference is sure', () => {
    render(<PromptRanking scored={[scored('old', 0.3), scored('new', 0.95)]} questions={100} />);
    expect(screen.getByText('new is better, also when luck counts.')).toBeInTheDocument();
  });
});
