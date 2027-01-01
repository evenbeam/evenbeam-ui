import { FlowDraft } from './FlowDraft';
import { FlowLayout } from './FlowLayout';

describe('FlowLayout', () => {
  it('puts each step right of what it reads, and two free steps in one column', () => {
    const layout = new FlowLayout(
      new FlowDraft([FlowDraft.search('rules', 'terms'), FlowDraft.model('short', 'm', '{question}'), FlowDraft.model('answer', 'm', '{rules} {short} {question}')]),
    );
    const at = (id: string) => layout.nodes.find((node) => node.id === id)!;
    expect(at('rules').x).toBe(at('short').x);
    expect(at('short').y).toBeGreaterThan(at('rules').y);
    expect(at('answer').x).toBeGreaterThan(at('rules').x);
    expect(layout.lines.map((line) => line.id)).toEqual(['>rules', '>short', 'rules>answer', 'short>answer', '>answer']);
  });

  it('draws one line for two fields of the question', () => {
    const layout = new FlowLayout(new FlowDraft([FlowDraft.model('answer', 'm', '{question} {product}')]));
    expect(layout.lines).toHaveLength(1);
  });
});
