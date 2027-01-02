import { Rows } from './Rows';

describe('Rows', () => {
  it('keeps the kind of a value', () => {
    expect(Rows.value('3', 2)).toBe(3);
    expect(Rows.value('3', 'no')).toBe('3');
    expect(Rows.value('["a"]', [])).toEqual(['a']);
    expect(Rows.value('', undefined)).toBeNull();
    expect(() => Rows.value('three', 2)).toThrow('“three”');
  });

  it('finds rows by any field', () => {
    expect(Rows.matching([{ q: 'Refund?', a: 'yes' }, { q: 'Shoes', a: 'no' }], 'REFUND')).toEqual([0]);
    expect(Rows.fields([{ id: 1 }, { id: 2, note: 'x' }])).toEqual(['id', 'note']);
  });
});
