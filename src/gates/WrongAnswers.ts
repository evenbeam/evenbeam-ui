import type { Run, StepResult } from '../api/types';
import { FlowDraft } from '../flow/FlowDraft';
import { t } from '../i18n';

type Bag = Record<string, unknown>;
const bag = (value: unknown): Bag => (value && typeof value === 'object' ? (value as Bag) : {});

interface Row {
  item_id: string;
  rerun: number;
  expected: string | null;
  output?: string | null;
  error?: string | null;
  latency_s?: number;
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

  /** The step where it went wrong: a search without the right document, else the last step. */
  get brokeAt(): string {
    return (this.steps.find((step) => step.error || step.source_found === false) ?? this.steps[this.steps.length - 1]).name;
  }

  get question(): string {
    return this.asked[0]?.[1] ?? this.id;
  }

  /** From the nodes of a gate. Those of the version that it compares with start with ``baseline_``. */
  static of(run: Run): WrongAnswers[] {
    const own = run.nodes.filter((node) => !node.node_id.startsWith('baseline_')).map((node) => bag(node.outputs));
    const items = new Map(own.flatMap((outputs) => (bag(outputs.dataset).items as { id: string; fields: Bag }[] | undefined) ?? []).map((item) => [item.id, item]));
    const passed = bag(own.map((outputs) => bag(outputs.scores).passed).find(Boolean));
    const rows = own.flatMap((outputs) => (bag(outputs.predictions).rows as Row[] | undefined) ?? []);
    return rows
      .filter((row) => !row.rerun && passed[row.item_id] === false)
      .map((row) => {
        const { [FlowDraft.EXPECTED_SOURCE]: source, ...fields } = items.get(row.item_id)?.fields ?? {};
        const asked = Object.entries(fields).map(([name, value]): [string, string] => [name, typeof value === 'string' ? value : JSON.stringify(value)]);
        const steps = row.steps?.length ? row.steps : [{ name: t('answer'), kind: 'model', output: row.output ?? '', error: row.error ?? null, latency_s: row.latency_s } as StepResult];
        return new WrongAnswers(row.item_id, asked, row.expected, source ? String(source) : null, steps);
      });
  }
}
