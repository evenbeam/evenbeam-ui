import { expect, it } from 'vitest';
import { Limits } from './Limits';
import { TrialReason } from './TrialReason';

it.each([
  ['match: 0.61 < 0.75', 'Accuracy: sure of 61%, the limit is 75%'],
  ['latency: 12.4 s > 10 s', 'Speed: 12.4 s, the limit is 10 s'],
  ['match: 40 rows, it needs 73', 'Accuracy: 40 questions, it needs 73'],
  ['vs_baseline:match: worse than production', 'Against live: worse than the live version'],
  ['something else', 'something else'],
])('says "%s" in plain words', (why, text) => expect(TrialReason.say(why)).toBe(text));

it('asks for more questions when a limit gets higher', () => {
  const rows = [0.7, 0.9, 0.95].map((value) => Limits.rowsFor('match', value));
  expect(rows).toEqual([...rows].sort((a, b) => a - b));
  expect(rows[2]).toBe(73);
  expect(Limits.rows([{ id: 'match', value: 0.95 }, { id: 'determinism', value: undefined }] as never)).toBe(73);
});
