import { describe, expect, it } from 'vitest';
import { WordDiff } from './WordDiff';

const marked = (text: string, other: string) => WordDiff.parts(text, other).filter((part) => part.changed).map((part) => part.text.trim());

describe('WordDiff', () => {
  it('marks only the words that differ and keeps the whole text', () => {
    const a = 'Answer yes or no. The limit is 14 days.';
    const b = 'Answer yes or no. The limit is 30 days.';
    expect(marked(a, b)).toEqual(['14']);
    expect(marked(b, a)).toEqual(['30']);
    expect(WordDiff.parts(a, b).map((part) => part.text).join('')).toBe(a);
  });

  it('marks nothing in the same text and everything in a new one', () => {
    expect(marked('same', 'same')).toEqual([]);
    expect(marked('new text', '')).toEqual(['new text']);
    expect(WordDiff.parts('', 'x')).toEqual([]);
  });
});
