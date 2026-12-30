import type { Run, StepResult } from '../api/types';
import { FlowDraft } from '../flow/FlowDraft';

interface Item {
  id: string;
  fields: Record<string, unknown>;
}

interface Row {
  item_id: string;
  rerun: number;
  expected: string | null;
  steps?: StepResult[];
}

/** One question that the agent answered wrong, with what every step gave. */
export class WrongAnswers {
  private constructor(
    readonly id: string,
    readonly asked: [string, string][],
    readonly expected: string | null,
    /** The phrase of the right document, when the dataset has it. */
    readonly source: string | null,
    readonly steps: StepResult[],
  ) {}

  /** From the nodes of a gate. Those of the version that it compares with start with ``baseline_``. */
  static of(run: Run): WrongAnswers[] {
    const output = (type: string, port: string) =>
      (run.nodes.find((item) => item.node_type === type && !item.node_id.startsWith('baseline_'))?.outputs as Record<string, unknown> | null | undefined)?.[port];
    const items = new Map(((output('dataset_loader', 'dataset') as { items?: Item[] })?.items ?? []).map((item) => [item.id, item]));
    const passed = (output('match_scorer', 'scores') as { passed?: Record<string, boolean> })?.passed ?? {};
    const rows = (output('agent_flow', 'predictions') as { rows?: Row[] })?.rows ?? [];
    return rows
      .filter((row) => row.rerun === 0 && passed[row.item_id] === false && row.steps?.length)
      .map((row) => {
        const { [FlowDraft.EXPECTED_SOURCE]: source, ...fields } = items.get(row.item_id)?.fields ?? {};
        const asked = Object.entries(fields).map(([name, value]): [string, string] => [name, typeof value === 'string' ? value : JSON.stringify(value)]);
        return new WrongAnswers(row.item_id, asked, row.expected, source ? String(source) : null, row.steps!);
      });
  }
}
