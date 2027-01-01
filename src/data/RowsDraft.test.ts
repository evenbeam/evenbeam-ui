import { RowsDraft } from './RowsDraft';

const ROWS = [
  { id: 1, question: 'Refund?', label: 'yes' },
  { id: 2, question: 'Shoes?', label: 'no', note: 'sale' },
];

describe('RowsDraft', () => {
  it('saves what did not change as it was', () => {
    expect(RowsDraft.of(ROWS).rows()).toEqual(ROWS);
  });

  it('counts and saves changed, new and removed rows', () => {
    const draft = RowsDraft.of(ROWS).write(0, 'label', 'no').toggle(1).add().write(2, 'id', '3').write(2, 'question', 'Late?').write(2, 'label', 'no');
    expect(draft.changes()).toEqual({ changed: 1, added: 1, removed: 1 });
    expect(draft.problem()).toBeNull();
    expect(draft.rows()).toEqual([
      { id: 1, question: 'Refund?', label: 'no' },
      { id: 3, question: 'Late?', label: 'no' },
    ]);
  });

  it('names a row that cannot be saved', () => {
    expect(RowsDraft.of(ROWS).write(0, 'id', 'one').problem()).toContain('Row 1: “one”');
    expect(RowsDraft.of(ROWS).add().problem()).toBe('Row 3 is empty. Fill it or remove it.');
    expect(RowsDraft.of(ROWS).toggle(0).toggle(1).problem()).toBe('A dataset needs one row or more.');
  });
});
