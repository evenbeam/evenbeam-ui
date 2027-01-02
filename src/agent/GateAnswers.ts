import type { Run } from '../api/types';

type Bag = Record<string, unknown>;
const bag = (value: unknown): Bag => (value && typeof value === 'object' ? (value as Bag) : {});

export interface GivenAnswer {
  question: string;
  expected: string;
  said: string;
  /** Undefined: no check compared it. */
  right: boolean | undefined;
}

/** What a version said to each question of its gate, by the id of the row. */
export class GateAnswers {
  static of(run: Run): Map<string, GivenAnswer> {
    const own = run.nodes.filter((node) => !node.node_id.startsWith('baseline_')).map((node) => bag(node.outputs));
    const items = own.flatMap((outputs) => (bag(outputs.dataset).items as Bag[] | undefined) ?? []);
    const passed = bag(own.map((outputs) => bag(outputs.scores).passed).find(Boolean));
    const rows = own.flatMap((outputs) => (bag(outputs.predictions).rows as Bag[] | undefined) ?? []).filter((row) => !row.rerun);
    const said = new Map(rows.map((row) => [String(row.item_id), row]));
    return new Map(
      items.map((item) => {
        const id = String(item.id);
        const row = said.get(id);
        return [id, { question: GateAnswers.text(Object.values(bag(item.fields))[0]), expected: GateAnswers.text(row?.expected ?? item.expected), said: GateAnswers.text(row?.output ?? row?.error), right: passed[id] as boolean | undefined }];
      }),
    );
  }

  private static text(value: unknown): string {
    return value === null || value === undefined ? '' : typeof value === 'string' ? value : JSON.stringify(value);
  }
}
