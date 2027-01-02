import type { StepSummary, VersionSpec } from '../api/types';
import { FlowDraft } from '../flow/FlowDraft';

/** The table of the steps in a sample gate: two of three wrong answers come from the search. */
export class DemoSteps {
  private static readonly SEARCH_S = 0.2;

  static summaries(spec: VersionSpec, rows: number, wrong: number, p95: number): StepSummary[] {
    const { steps } = FlowDraft.ofSpec(spec);
    if (steps.length < 2) return [];
    const models = steps.filter((step) => step.kind === 'model').length;
    const search = models < steps.length ? Math.round((wrong * 2) / 3) : null;
    return steps.map((step, index) => ({
      name: step.name,
      kind: step.kind,
      model: step.kind === 'model' ? step.model : null,
      n: rows,
      errors: 0,
      p95_s: step.kind === 'search' ? DemoSteps.SEARCH_S : p95 / models,
      wrong_answers: wrong,
      wrong_here: search === null ? null : step.kind === 'search' ? search : index === steps.length - 1 ? wrong - search : null,
    }));
  }
}
