import type { NodeRun } from '../api/types';
import type { AnswerRow } from './AnswerTable';

/** One port of a node in a run, with the value that went through it. */
export interface PortData {
  port: string;
  type: string;
  /** The node on the other side of the line; empty for an output. */
  from: string;
  /** Undefined: that node has no result (yet). */
  value: unknown;
}

/** A value as a table, when it has rows. */
export interface DataTable {
  columns: string[];
  rows: string[][];
}

interface Line {
  source: string;
  sourceHandle?: string | null;
  target: string;
  targetHandle?: string | null;
}

interface Port {
  name: string;
  type: string;
}

type Bag = Record<string, unknown>;
const isBag = (value: unknown): value is Bag => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * What a node got and what it gave in one run. A run keeps the outputs of
 * each node; the input of a node is the output on the other end of its lines.
 */
export class NodeData {
  constructor(
    private readonly runs: NodeRun[],
    private readonly lines: Line[],
  ) {}

  /** The values that went in, before the node ran. */
  inputs(node: string, ports: Port[]): PortData[] {
    return ports.flatMap((port) =>
      this.lines
        .filter((line) => line.target === node && line.targetHandle === port.name)
        .map((line) => ({ port: port.name, type: port.type, from: line.source, value: this.output(line.source, line.sourceHandle ?? '') })),
    );
  }

  /** The values that came out. */
  outputs(node: string, ports: Port[]): PortData[] {
    return ports.map((port) => ({ port: port.name, type: port.type, from: '', value: this.output(node, port.name) }));
  }

  /** The text of each question of the run, by the id of its row. */
  questions(): Map<string, string> {
    const items = this.runs.flatMap((run) => Object.values(run.outputs ?? {})).flatMap((value) => (isBag(value) && Array.isArray(value.items) ? value.items.filter(isBag) : []));
    return new Map(
      items.map((item) => {
        const fields = isBag(item.fields) ? item.fields : {};
        return [NodeData.text(item.id), NodeData.text(fields.question ?? fields.text ?? Object.values(fields)[0] ?? item.id)];
      }),
    );
  }

  /** The answers of a model; null: the value is something else. */
  static answers(value: unknown): AnswerRow[] | null {
    return isBag(value) && Array.isArray(value.rows) && value.rows.every((row) => isBag(row) && 'item_id' in row && 'output' in row) ? (value.rows as unknown as AnswerRow[]) : null;
  }

  private output(node: string, port: string): unknown {
    return this.runs.find((run) => run.node_id === node)?.outputs?.[port] ?? undefined;
  }

  /** The rows of a dataset, of answers or of scores; null: not a table. */
  static table(value: unknown): DataTable | null {
    if (!isBag(value)) return null;
    if (Array.isArray(value.items)) {
      const items = value.items.filter(isBag);
      const fields = [...new Set(items.flatMap((item) => Object.keys(isBag(item.fields) ? item.fields : {})))];
      const expected = items.some((item) => item.expected !== null && item.expected !== undefined && !fields.some((field) => (item.fields as Bag)?.[field] === item.expected));
      return {
        columns: ['id', ...fields, ...(expected ? ['expected'] : [])],
        rows: items.map((item) => [NodeData.text(item.id), ...fields.map((field) => NodeData.text((item.fields as Bag)?.[field])), ...(expected ? [NodeData.text(item.expected)] : [])]),
      };
    }
    if (Array.isArray(value.rows)) {
      const rows = value.rows.filter(isBag);
      const known = ['item_id', 'rerun', 'output', 'expected', 'latency_s', 'error'];
      const columns = known.filter((column) => column === 'item_id' || column === 'output' || rows.some((row) => row[column] !== null && row[column] !== undefined && row[column] !== 0));
      return { columns, rows: rows.map((row) => columns.map((column) => (column === 'latency_s' && typeof row[column] === 'number' ? `${row[column].toFixed(2)} s` : NodeData.text(row[column])))) };
    }
    if (isBag(value.passed)) return { columns: ['item_id', 'passed'], rows: Object.entries(value.passed).map(([id, passed]) => [id, passed ? '✓' : '✕']) };
    return null;
  }

  static text(value: unknown): string {
    if (value === null || value === undefined) return '';
    return typeof value === 'string' ? value : JSON.stringify(value);
  }
}
