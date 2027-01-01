import type { FlowAnswer, FlowStep, LiveUse, StepResult } from '../api/types';
import { FlowDraft } from '../flow/FlowDraft';
import { DemoModel } from './DemoModel';

/** The document of the demo, in pieces. */
const PIECES = [
  'A customer can cancel within 14 days after the start of a plan and gets the full price back.',
  'A plan with more than 500 API calls has no refund, also within the 14 days.',
  'A refund goes to the card that paid. It takes three to five working days.',
  'The annual plan gives two months for free and renews by itself.',
];

/** Agents with steps in the demo: a rule makes each output, the same one each time. */
export class DemoFlow {
  static run(steps: FlowStep[], fields: Record<string, string>): FlowAnswer {
    const values = { ...fields };
    const results = steps.map((step): StepResult => {
      const result = step.kind === 'search' ? DemoFlow.search(step.name, values, step.top_k ?? 2) : DemoFlow.ask(step, values);
      values[step.name] = result.output ?? '';
      return result;
    });
    const seconds = results.reduce((sum, step) => sum + step.latency_s!, 0);
    return { output: results[results.length - 1].output ?? null, latency_s: Math.round(seconds * 100) / 100, error: null, ttft_s: null, load_s: 0, steps: results };
  }

  private static search(name: string, values: Record<string, string>, count: number): StepResult {
    const pieces = DemoFlow.pieces(values, count);
    return { name, kind: 'search', output: pieces.join('\n\n'), pieces, latency_s: 0.1, load_s: 0, cut: false };
  }

  static get document(): string {
    return PIECES.join('\n\n');
  }

  /** The pieces with the most words of the values first. */
  static pieces(values: Record<string, string>, count: number): string[] {
    const words = new Set(Object.values(values).join(' ').toLowerCase().match(/[\p{L}\d]{4,}/gu) ?? []);
    const hits = (piece: string) => (piece.toLowerCase().match(/[\p{L}\d]{4,}/gu) ?? []).filter((word) => words.has(word)).length;
    return [...PIECES].sort((a, b) => hits(b) - hits(a)).slice(0, count);
  }

  private static ask(step: Extract<FlowStep, { kind: 'model' }>, values: Record<string, string>): StepResult {
    const question = values.question ?? Object.values(values)[0] ?? '';
    const context = FlowDraft.fields(step.template).filter((name) => name !== 'question').map((name) => values[name] ?? '').join(' ');
    const output = DemoModel.answer(question, step.model, context);
    return { name: step.name, kind: 'model', model: step.model, output, pieces: [], latency_s: DemoModel.seconds(question, step.model), load_s: 0, prompt_tokens: Math.round((question.length + context.length) / 4) + 24, completion_tokens: Math.round(output.length / 4), cut: false };
  }

  static use(requests: number, limit: number | null, live: boolean): LiveUse {
    return { day: new Date().toISOString().slice(0, 10), answers: live ? 236 : 0, errors: live ? 1 : 0, p95_s: live ? 1.9 : null, project_requests: requests, project_limit: limit };
  }
}
