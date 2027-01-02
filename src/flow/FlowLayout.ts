import type { FlowStep } from '../api/types';
import { FlowDraft } from './FlowDraft';

export interface PlacedNode {
  id: string;
  /** Null: the question, where every flow starts. */
  step: FlowStep | null;
  x: number;
  y: number;
}

export interface PlacedLine {
  id: string;
  /** What goes along the line, e.g. "question". */
  name: string;
  path: string;
}

/** Places the steps of an agent like the nodes of the Studio: a step stands right of everything that it reads. */
export class FlowLayout {
  static readonly WIDTH = 188;
  static readonly HEIGHT = 128;
  private static readonly GAP_X = 68;
  private static readonly GAP_Y = 26;
  /** Room above the nodes for a line that passes over a column. */
  private static readonly ARC = 34;

  readonly nodes: PlacedNode[] = [];
  readonly lines: PlacedLine[] = [];
  readonly width: number;
  readonly height: number;

  constructor(flow: FlowDraft) {
    const columns = new Map<string, number>();
    const rows: number[] = [1];
    const top = this.passes(flow) ? FlowLayout.ARC : 0;
    this.nodes.push({ id: '', step: null, x: 0, y: top });
    for (const step of flow.steps) {
      const column = 1 + Math.max(0, ...FlowDraft.uses(step).map((name) => columns.get(name) ?? 0));
      const row = rows[column] ?? 0;
      rows[column] = row + 1;
      columns.set(step.name, column);
      this.nodes.push({ id: step.name, step, x: column * (FlowLayout.WIDTH + FlowLayout.GAP_X), y: top + row * (FlowLayout.HEIGHT + FlowLayout.GAP_Y) });
    }
    for (const step of flow.steps) for (const name of FlowDraft.uses(step)) this.connect(name, step.name);
    this.width = Math.max(...this.nodes.map((node) => node.x)) + FlowLayout.WIDTH;
    this.height = Math.max(...this.nodes.map((node) => node.y)) + FlowLayout.HEIGHT;
  }

  /** A line over a whole column, e.g. the question that also the last step reads. */
  private passes(flow: FlowDraft): boolean {
    const made = new Set<string>();
    return flow.steps.some((step, index) => {
      const fromStart = FlowDraft.uses(step).some((name) => !made.has(name));
      made.add(step.name);
      return index > 0 && fromStart;
    });
  }

  private connect(name: string, to: string): void {
    const target = this.nodes.find((node) => node.id === to)!;
    // A field that no step makes comes from the question.
    const source = this.nodes.find((node) => node.id === name) ?? this.nodes[0];
    const middle = FlowLayout.HEIGHT / 2;
    const [x1, y1, x2, y2] = [source.x + FlowLayout.WIDTH, source.y + middle, target.x, target.y + middle];
    const far = x2 - x1 > FlowLayout.GAP_X + 1;
    const half = FlowLayout.GAP_X / 2;
    const path = far
      ? `M${x1} ${y1} C${x1 + half} ${y1} ${x1 + half / 2} 10 ${x1 + FlowLayout.GAP_X} 10 L${x2 - FlowLayout.GAP_X} 10 C${x2 - half / 2} 10 ${x2 - half} ${y2} ${x2} ${y2}`
      : `M${x1} ${y1} C${x1 + half} ${y1} ${x2 - half} ${y2} ${x2} ${y2}`;
    const id = `${source.id}>${to}`;
    if (!this.lines.some((line) => line.id === id)) this.lines.push({ id, name, path });
  }
}
