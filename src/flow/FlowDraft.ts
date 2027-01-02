import type { FlowStep, ModelStep, SearchStep, VersionSpec, Workflow } from '../api/types';
import { t } from '../i18n';

const FIELD = /\{\{|\}\}|\{([\p{L}_][\p{L}\p{N}_]*)\}/gu;
const NAME = /^[\p{L}_][\p{L}\p{N}_]{0,39}$/u;
const NODE = 'agent_flow';

/** The steps of an agent from the question to the answer. A change gives a new draft. The server has the same rules in ``flow/rules.py``. */
export class FlowDraft {
  /** The dataset field that names the right document, for the gate only. */
  static readonly EXPECTED_SOURCE = 'expected_source';
  static readonly MOST_STEPS = 10;

  constructor(readonly steps: FlowStep[]) {}

  static blank(): FlowDraft {
    return new FlowDraft([FlowDraft.model(t('answer'), '', '{question}')]);
  }

  static model(name: string, model = '', template = ''): ModelStep {
    return { kind: 'model', name, model, system: '', template, temperature: 0, max_tokens: 512 };
  }

  static search(name: string, corpus = ''): SearchStep {
    return { kind: 'search', name, corpus_ref: corpus, query: '{question}', chunk_size: 300, chunk_overlap: 30, top_k: 2 };
  }

  /** An older RAG version has its search next to the prompt, as ``context``. */
  static ofSpec(spec: VersionSpec): FlowDraft {
    const before: FlowStep[] = [...(spec.steps ?? [])];
    if (!before.length && spec.corpus_ref && FlowDraft.fields(spec.prompt.template).includes('context')) {
      const { chunk_size = 300, chunk_overlap = 30, top_k = 2 } = spec.rag ?? {};
      before.push({ ...FlowDraft.search('context', spec.corpus_ref), chunk_size, chunk_overlap, top_k });
    }
    const taken = before.map((step) => step.name);
    const name = NAME.test(spec.prompt.name) && !taken.includes(spec.prompt.name) ? spec.prompt.name : FlowDraft.free('answer', taken);
    const answer = {
      ...FlowDraft.model(name, spec.model, spec.prompt.template),
      system: spec.prompt.system ?? '',
      temperature: Number(spec.params?.temperature ?? 0),
      max_tokens: Number(spec.params?.max_tokens ?? 512),
    };
    return new FlowDraft([...before, answer]);
  }

  /** Null: the workflow is one of the canvas, not an agent. */
  static ofWorkflow(workflow: Workflow): FlowDraft | null {
    const [node, ...others] = workflow.nodes;
    if (!node || others.length || node.type !== NODE) return null;
    return new FlowDraft((node.config?.flow as { steps: FlowStep[] }).steps);
  }

  static fields(text: string): string[] {
    return [...new Set([...text.matchAll(FIELD)].flatMap((match) => match[1] ?? []))];
  }

  static uses(step: FlowStep): string[] {
    return FlowDraft.fields(step.kind === 'search' ? (step.query ?? '') : step.template);
  }

  private static free(name: string, taken: string[]): string {
    if (!taken.includes(name)) return name;
    let number = 2;
    while (taken.includes(`${name}_${number}`)) number += 1;
    return `${name}_${number}`;
  }

  get last(): FlowStep {
    return this.steps[this.steps.length - 1];
  }

  /** The fields that come from the question. */
  inputs(): string[] {
    const made = new Set<string>();
    const needed = new Set<string>();
    for (const step of this.steps) {
      for (const name of FlowDraft.uses(step)) if (!made.has(name)) needed.add(name);
      made.add(step.name);
    }
    return [...needed];
  }

  /** What the step at ``index`` can use in its text. */
  offers(index: number): string[] {
    const inputs = this.inputs();
    return [...(inputs.length ? inputs : ['question']), ...this.steps.slice(0, index).map((step) => step.name)];
  }

  /** Why the flow cannot answer; null: it is linked from the first step to the last. */
  problem(): string | null {
    const names = this.steps.map((step) => step.name);
    const bad = names.find((name) => !NAME.test(name));
    if (bad !== undefined) return t('“{0}” cannot be a step name. Use letters, digits and _.', bad);
    const twice = names.find((name, index) => names.indexOf(name) !== index);
    if (twice) return t('Two steps have the name “{0}”.', twice);
    if (this.last.kind !== 'model') return t('The last step must be a model. It gives the answer.');
    return this.unfinished() ?? this.wrongLink() ?? this.unused();
  }

  /** A field of the question that looks like a typing error. It can still be a column of the dataset, so the flow may run. */
  doubt(): string | null {
    const known = ['question', ...this.steps.map((step) => step.name)];
    for (const field of this.inputs()) {
      const meant = known.includes(field) ? undefined : known.find((name) => name.length > 3 && FlowDraft.distance(field, name) <= 2);
      if (meant) return t('The flow asks for {0}. Did you mean {1}?', `{${field}}`, `{${meant}}`);
    }
    return null;
  }

  /** How many letters to change, add or remove. */
  private static distance(from: string, to: string): number {
    let row: number[] = Array.from({ length: to.length + 1 }, (_, index) => index);
    for (let i = 1; i <= from.length; i += 1) {
      const next = [i];
      for (let j = 1; j <= to.length; j += 1) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (from[i - 1] === to[j - 1] ? 0 : 1));
      row = next;
    }
    return row[to.length];
  }

  private unfinished(): string | null {
    for (const step of this.steps) {
      if (step.kind === 'search' && !step.corpus_ref) return t('Choose the documents of the step “{0}”.', step.name);
      if (step.kind === 'search' && (step.chunk_overlap ?? 0) >= (step.chunk_size ?? 300)) return t('In “{0}” the overlap must be less than the chunk.', step.name);
      if (step.kind === 'model' && !step.model) return t('Choose the model of the step “{0}”.', step.name);
      if (step.kind === 'model' && (step.max_tokens ?? 512) < 1) return t('In “{0}” the longest answer must be 1 token or more.', step.name);
      if (!(step.kind === 'model' ? step.template : (step.query ?? '')).trim()) return t('The step “{0}” has no text.', step.name);
    }
    return null;
  }

  private wrongLink(): string | null {
    const later = new Set(this.steps.map((step) => step.name));
    for (const step of this.steps) {
      if (step === this.last) later.clear();
      const early = FlowDraft.uses(step).find((name) => later.has(name));
      if (early) return t('“{0}” uses {1}, which comes after it.', step.name, `{${early}}`);
      if (FlowDraft.uses(step).includes(FlowDraft.EXPECTED_SOURCE)) return t('“{0}” uses {1}. That field is for the gate: with it the agent would see the solution.', step.name, `{${FlowDraft.EXPECTED_SOURCE}}`);
      later.delete(step.name);
    }
    return this.inputs().length ? null : t('No step uses the question. Put {question} in a prompt.');
  }

  private unused(): string | null {
    const used = new Set(this.steps.flatMap(FlowDraft.uses));
    const idle = this.steps.slice(0, -1).find((step) => !used.has(step.name));
    return idle ? t('No later step uses {0}. Put it in a prompt.', `{${idle.name}}`) : null;
  }

  /** The step at ``index`` with changes. A new name goes into the texts that use the old one. */
  change(index: number, part: Partial<SearchStep> | Partial<ModelStep>): FlowDraft {
    const before = this.steps[index];
    const renamed = part.name !== undefined && part.name !== before.name && NAME.test(part.name) && NAME.test(before.name);
    return new FlowDraft(
      this.steps.map((step, at) => {
        if (at === index) return { ...step, ...part } as FlowStep;
        return renamed && at > index ? FlowDraft.renamed(step, before.name, part.name!) : step;
      }),
    );
  }

  private static renamed(step: FlowStep, from: string, to: string): FlowStep {
    const text = (value: string) => value.replaceAll(FIELD, (match, name) => (name === from ? `{${to}}` : match));
    return step.kind === 'search' ? { ...step, query: text(step.query ?? '') } : { ...step, template: text(step.template) };
  }

  /** A new step before ``index``. The next step gets its output, so it is linked. */
  insert(index: number, kind: FlowStep['kind']): FlowDraft {
    const taken = this.steps.map((step) => step.name);
    const step = kind === 'search' ? FlowDraft.search(FlowDraft.free(t('search'), taken)) : FlowDraft.model(FlowDraft.free(t('step'), taken), '', this.linkedText(index));
    const after = this.steps[index];
    const linked = after?.kind === 'model' ? [{ ...after, template: `${after.template}\n\n{${step.name}}` }] : after ? [after] : [];
    return new FlowDraft([...this.steps.slice(0, index), step, ...linked, ...this.steps.slice(index + 1)]);
  }

  private linkedText(index: number): string {
    return this.offers(index).map((name) => `{${name}}`).join('\n\n');
  }

  /** Without the step, and without its output in the other texts. */
  remove(index: number): FlowDraft {
    const gone = `{${this.steps[index].name}}`;
    const clean = (text: string) => text.replaceAll(gone, '').replaceAll(/\n{3,}/g, '\n\n').trim();
    return new FlowDraft(
      this.steps
        .filter((_, at) => at !== index)
        .map((step) => (step.kind === 'search' ? { ...step, query: clean(step.query ?? '') } : { ...step, template: clean(step.template) })),
    );
  }

  move(index: number, by: -1 | 1): FlowDraft {
    const steps = [...this.steps];
    [steps[index], steps[index + by]] = [steps[index + by], steps[index]];
    return new FlowDraft(steps);
  }

  /** The body of a new version. ``judge`` of the version before stays. */
  toSpec(before?: VersionSpec): Omit<VersionSpec, 'prompt'> & { prompt: Omit<VersionSpec['prompt'], 'version'> } {
    const answer = this.last as ModelStep;
    const steps = this.steps.slice(0, -1);
    // A prompt name can have a "-", a step name cannot: the version keeps its own name.
    const name = before && FlowDraft.ofSpec(before).last.name === answer.name ? before.prompt.name : answer.name;
    const params: Record<string, unknown> = { ...before?.params, temperature: answer.temperature, max_tokens: answer.max_tokens };
    // A value that the version did not set stays out, so the same agent is the same version.
    if (before && before.params?.temperature === undefined && !answer.temperature) delete params.temperature;
    if (before && before.params?.max_tokens === undefined && answer.max_tokens === FlowDraft.model('').max_tokens) delete params.max_tokens;
    return {
      model: answer.model,
      prompt: { name, system: answer.system ?? '', template: answer.template },
      params,
      tools: [],
      steps: steps.length ? steps : null,
      judge: before?.judge ?? null,
    };
  }

  /** How a flow is saved in the list of workflows. */
  toWorkflow(name: string): Workflow {
    return { name, nodes: [{ id: 'agent', type: NODE, config: { flow: { steps: this.steps } } }], edges: [] } as unknown as Workflow;
  }

  same(other: FlowDraft): boolean {
    return JSON.stringify(this.steps) === JSON.stringify(other.steps);
  }
}
