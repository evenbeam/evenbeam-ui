import type { VersionSpec } from '../api/types';
import { FlowDraft } from './FlowDraft';

const three = () => new FlowDraft([FlowDraft.search('search', 'rules'), FlowDraft.model('short', 'small', '{question} {search}'), FlowDraft.model('reply', 'big', '{short}')]);

describe('FlowDraft', () => {
  it('has no problem when every step is linked', () => {
    expect(three().problem()).toBeNull();
    expect(three().inputs()).toEqual(['question']);
    expect(three().offers(2)).toEqual(['question', 'search', 'short']);
  });

  it.each([
    ['a step without a model', [FlowDraft.model('reply', '', '{question}')], 'Choose the model'],
    ['a search at the end', [FlowDraft.search('search', 'rules')], 'last step must be a model'],
    ['two steps with one name', [FlowDraft.search('a', 'rules'), FlowDraft.model('a', 'm', '{a}')], 'Two steps'],
    ['an output that is not there yet', [FlowDraft.model('a', 'm', '{question} {b}'), FlowDraft.model('b', 'm', '{a}'), FlowDraft.model('c', 'm', '{b}')], 'comes after it'],
    ['a step without use', [FlowDraft.search('search', 'rules'), FlowDraft.model('reply', 'm', '{question}')], 'No later step uses {search}'],
    ['a prompt without the question', [FlowDraft.model('reply', 'm', 'Hello')], 'No step uses the question'],
    ['the solution of the gate', [FlowDraft.model('reply', 'm', '{expected_source}')], 'for the gate'],
  ])('names %s', (_, steps, problem) => {
    expect(new FlowDraft(steps).problem()).toContain(problem);
  });

  it('links a new step to the one after it, and takes it away again', () => {
    const added = FlowDraft.blank().change(0, { model: 'm' }).insert(0, 'search').change(0, { corpus_ref: 'rules' });
    expect(added.problem()).toBeNull();
    expect(added.remove(0).steps[0]).toMatchObject({ template: '{question}' });
  });

  it('renames an output in the texts that use it', () => {
    const renamed = three().change(0, { name: 'pieces' });
    expect(renamed.steps[1]).toMatchObject({ template: '{question} {pieces}' });
  });

  it('gives the same steps back from a version and from a saved workflow', () => {
    const spec = three().toSpec() as VersionSpec;
    expect(spec.model).toBe('big');
    expect(FlowDraft.ofSpec(spec).same(three())).toBe(true);
    expect(FlowDraft.ofWorkflow(three().toWorkflow('x'))?.same(three())).toBe(true);
  });

  it('gives the same version back when nothing changed', () => {
    const spec = { model: 'm', prompt: { name: 'iade-cevap', version: '1', system: '', template: '{question}' }, params: { temperature: 0 } } as unknown as VersionSpec;
    const draft = FlowDraft.ofSpec(spec);
    expect(draft.last.name).toBe('answer');
    expect(draft.toSpec(spec).prompt.name).toBe('iade-cevap');
    expect(draft.toSpec(spec).params).toEqual({ temperature: 0 });
    expect(draft.change(0, { name: 'reply', max_tokens: 90 }).toSpec(spec)).toMatchObject({ prompt: { name: 'reply' }, params: { temperature: 0, max_tokens: 90 } });
  });

  it('needs room for the answer', () => {
    expect(three().change(2, { max_tokens: 0 }).problem()).toContain('longest answer');
  });

  it('shows the documents of an older version as a step', () => {
    const spec = { model: 'm', prompt: { name: 'docs-answer', version: '1', system: '', template: '{context} {question}' }, corpus_ref: 'rules', rag: { chunk_size: 200, chunk_overlap: 0, top_k: 3, embedder: 'x' } } as VersionSpec;
    expect(FlowDraft.ofSpec(spec).steps.map((step) => step.name)).toEqual(['context', 'answer']);
  });
});
