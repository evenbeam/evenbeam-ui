import { expect, it } from 'vitest';
import { LineDiff } from './LineDiff';

it('keeps the common lines and marks what is new and what is gone', () => {
  expect(LineDiff.of('a\nb\nc', 'a\nx\nc\nd').map((line) => [line.kind, line.text])).toEqual([
    ['same', 'a'],
    ['gone', 'b'],
    ['new', 'x'],
    ['same', 'c'],
    ['new', 'd'],
  ]);
});
