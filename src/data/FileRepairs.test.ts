import { describe, expect, it } from 'vitest';
import type { FieldRule, FileCheck } from '../api/types';
import { FileRepairs } from './FileRepairs';

const rule = (name: string, part: Partial<FieldRule>) => ({ name, kind: 'text', use: 'input', required: true, values: [], case_sensitive: false, ...part }) as FieldRule;
const RULES = [rule('label', { kind: 'choice', values: ['yes', 'no'] }), rule('price', { kind: 'number' }), rule('note', { required: false })];
const READ = { rows: 3, sample: [{ label: 'yes' }, { label: 'no' }, { label: 'yes' }], report: { rows: 3, fields: [], misfits: [{ row: 2, field: 'label', problem: 'x' }, { row: 3, field: 'price', problem: 'x' }] } } as unknown as FileCheck;

describe('repairs of a file', () => {
  it.each([
    ['label', 'YES', true],
    ['label', 'maybe', false],
    ['label', ' ', false],
    ['price', '12.5', true],
    ['price', 'twelve', false],
    ['note', '', true],
  ])('%s takes "%s": %s', (field, text, good) => expect(new FileRepairs().write(1, field, text).solves(1, field, RULES)).toBe(good));

  it('is complete when each wrong row has a good value or is left out', () => {
    const first = new FileRepairs().write(2, 'label', 'no');
    expect(first.complete(READ, RULES)).toBe(false);
    const both = first.leaveOut([3]);
    expect(both.complete(READ, RULES)).toBe(true);
    expect(both.leftOut).toBe(1);
    // The earlier object did not change.
    expect(first.leftOut).toBe(0);
  });

  it('sends null for a row that is left out', () => {
    expect(new FileRepairs().write(2, 'label', 'no').leaveOut([3]).toSend(RULES)).toEqual([
      { row: 2, fields: { label: 'no' } },
      { row: 3, fields: null },
    ]);
  });

  it('offers the values that are in the rows', () => expect(FileRepairs.valuesOf(READ, 'label')).toEqual(['no', 'yes']));
});
