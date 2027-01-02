import type { ProjectQuota } from '../api/types';
import { Spend } from './Spend';

const spend = (person: Partial<ProjectQuota['person']>, project: Partial<ProjectQuota> = {}) =>
  new Spend({ project: 'support', day: '2026-12-25', requests_today: 400, tokens_today: 50_000, requests_per_day: null, tokens_per_day: null, ...project, person: { tokens_today: 20_000, tokens_per_day: null, ...person } });

describe('Spend', () => {
  it('tells the use when there is no limit', () => {
    expect(spend({})).toMatchObject({ used: 50_000, percent: null, tone: 'none' });
  });

  it('turns yellow, orange and red as the tokens of the person end', () => {
    const at = (tokens_today: number) => spend({ tokens_today, tokens_per_day: 100_000 });
    expect([at(20_000), at(50_000), at(75_000), at(90_000), at(130_000)].map((item) => item.tone)).toEqual(['good', 'low', 'lower', 'empty', 'empty']);
    expect(at(99_999).percent).toBe(1);
    expect(at(130_000).percent).toBe(0);
  });

  it('counts the limit that ends first', () => {
    expect(spend({ tokens_per_day: 100_000 }, { requests_per_day: 500 })).toMatchObject({ used: 20_000, percent: 20 });
  });
});
