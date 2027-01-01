import { expect, it } from 'vitest';
import { Limits } from './Limits';

it.each([
  [0.95, 1, 0.99],
  [0.99, -1, 0.95],
  [0.95, -1, 0.9],
  [0.82, 1, 0.85],
  [0.82, -1, 0.8],
  [0.85, 1, 0.9],
  [0.5, -1, 0.5],
  [0.7, -1, 0.65],
] as const)('a rate of %s goes by %s to %s', (from, by, to) => expect(Limits.step('match', from, by)).toBe(to));

it('comes back to where it was after any way up and down', () => {
  for (const start of [0.5, 0.6, 0.75, 0.95]) expect(Limits.step('match', Limits.step('match', start, 1), -1)).toBe(start);
});

it('keeps a written number inside the values that make sense', () => {
  expect(Limits.inside('match', 0.974)).toBe(0.97);
  expect(Limits.inside('match', 97)).toBe(0.99);
  expect(Limits.inside(Limits.TIME, 0)).toBe(1);
  expect(Limits.inside(Limits.MARGIN, 0.03)).toBe(0.03);
});
