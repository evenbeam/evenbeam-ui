import type { EstimateRequest } from '../api/types';
import type { FlowDraft } from '../flow/FlowDraft';

/** The model requests of one question through a flow. */
export class FlowTokens {
  // Search results are not known yet: about three pieces of text.
  private static readonly FOUND = 1500;

  static of(flow: FlowDraft, fields: Record<string, string>): EstimateRequest | null {
    const asked = Object.values(fields).join(' ');
    const found = flow.steps.some((step) => step.kind !== 'model') ? ' '.repeat(FlowTokens.FOUND) : '';
    const questions = flow.steps.flatMap((step) => (step.kind === 'model' && step.model ? [{ model: step.model, text: `${step.system ?? ''}${step.template ?? ''}${asked}${found}` }] : []));
    return questions.length ? { questions } : null;
  }
}
