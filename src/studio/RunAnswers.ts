import type { NodeRun, Run, StepResult } from '../api/types';
import { GateProgress } from '../gates/GateProgress';
import type { AnswerRow } from './AnswerTable';
import { AnswerRule, type RuleConfig } from './AnswerRule';
import { NodeData } from './NodeData';

type Bag = Record<string, unknown>;
const bag = (value: unknown): Bag => (value && typeof value === 'object' ? (value as Bag) : {});

/** One question of a run with what the model said. */
export interface AskedQuestion {
  id: string;
  question: string;
  answer: string;
  error: string | null;
  expected: string | null;
  /** Undefined: nothing says yet if it is right. */
  right?: boolean;
  seconds: number | null;
  steps: StepResult[];
}

/** The answers of a run, also while they come: one line for each question, the repeats left out. */
export class RunAnswers {
  private constructor(
    readonly list: AskedQuestion[],
    readonly total: number,
  ) {}

  /** The node whose answers the run is about: not the one of the live version in a comparison. */
  static node(run: Run | undefined): NodeRun | undefined {
    return run?.nodes.find((node) => GateProgress.isAnswer(node.node_type) && !node.node_id.startsWith('baseline_'));
  }

  /** ``live``: the answers so far, when the node has no output yet. */
  static of(run: Run, live: AnswerRow[] = []): RunAnswers {
    const node = RunAnswers.node(run);
    const questions = new NodeData(run.nodes, []).questions();
    const rows = (node && NodeData.answers(bag(node.outputs).predictions)) ?? live;
    const scorer = run.workflow.nodes.find((item) => item.type === 'match_scorer' && !item.id.startsWith('baseline_'));
    const scores = bag(bag(run.nodes.find((item) => item.node_id === scorer?.id)?.outputs).scores).passed as Record<string, boolean> | undefined;
    const rule = scorer && new AnswerRule({ name: 'contains', ...(bag(scorer.config).scorer as Partial<RuleConfig>) });
    const list = rows
      .filter((row) => !(row as AnswerRow & { rerun?: number }).rerun)
      .map((row) => ({
        id: row.item_id,
        question: questions.get(row.item_id) ?? row.item_id,
        answer: row.output ?? '',
        error: row.error ?? null,
        expected: row.expected ?? null,
        right: scores?.[row.item_id] ?? (rule && row.expected ? !row.error && rule.passes(row.output ?? '', row.expected) : undefined),
        seconds: row.latency_s ?? null,
        steps: row.steps ?? [],
      }));
    const config = bag(run.workflow.nodes.find((item) => item.id === node?.node_id)?.config);
    return new RunAnswers(list, questions.size || Math.round((node?.total ?? list.length) / Math.max(1, Number(config.reruns ?? 1))));
  }

  get right(): number | undefined {
    return this.list.some((item) => item.right !== undefined) ? this.list.filter((item) => item.right).length : undefined;
  }
}
