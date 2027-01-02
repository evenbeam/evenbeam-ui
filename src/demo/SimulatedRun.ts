import type { GateRun, NodeRun, Run, Workflow } from '../api/types';
import { SampleRun } from './SampleRun';

type Status = NodeRun['status'];

interface Part {
  node: Workflow['nodes'][number];
  start: number;
  end: number;
  asks: boolean;
}

/** A run of the demo: its nodes go on with the clock of the page. */
export class SimulatedRun {
  /** The words of the server. */
  private static readonly NO_TOKENS = 'you have 0 of 100000 tokens left today. They come back at 00:00 UTC';
  private static readonly STEP_MS = 450;
  private static readonly ASK_MS = 16_000;
  /** The nodes that ask a model for each row. */
  private static readonly ASKING = /^(generate|agent_flow|rag_benchmark|prompt_evaluate|model_judge|service_check|code_review|.*_set|memory_.*)$/;

  private readonly started = Date.now();
  private readonly parts: Part[];
  private stoppedAt: number | null = null;
  private pausedAt: number | null = null;
  /** The time that the run was paused; it does not count. */
  private held = 0;

  constructor(
    readonly id: string,
    readonly workflow: Workflow,
    readonly about: Pick<Run, 'project' | 'workflow_id' | 'workflow_version' | 'started_from'>,
    /** The figures that the run gives when it is done. */
    readonly figures: GateRun,
    readonly rows: number,
    /** Answers of the run that this one continues. */
    readonly kept = 0,
    /** The answers that the tokens of the person allow; then the run stops. */
    private readonly most = Infinity,
  ) {
    let at = 0;
    this.parts = SimulatedRun.order(workflow).map((node) => {
      const asks = SimulatedRun.ASKING.test(node.type);
      const start = at;
      at += asks ? Math.max(1200, SimulatedRun.ASK_MS * (1 - kept / rows)) : SimulatedRun.STEP_MS;
      return { node, start, end: at, asks };
    });
  }

  get status(): Run['status'] {
    if (this.stoppedAt !== null || this.outOfTokens) return 'stopped';
    if (this.pausedAt !== null) return 'paused';
    return this.elapsed >= (this.parts.at(-1)?.end ?? 0) ? 'succeeded' : 'running';
  }

  /** The answers that the run has: a next run can use them. */
  get answered(): number {
    const first = this.parts.find((part) => part.asks);
    return first ? this.answers(first) : 0;
  }

  get canContinue(): boolean {
    return this.status === 'stopped' && this.answered > 0;
  }

  stop(): void {
    if (this.status === 'running') this.stoppedAt = Date.now();
    if (this.status === 'paused') this.stoppedAt = this.pausedAt;
  }

  pause(): void {
    if (this.status === 'running') this.pausedAt = Date.now();
  }

  resume(): void {
    if (this.status !== 'paused') return;
    this.held += Date.now() - this.pausedAt!;
    this.pausedAt = null;
  }

  /** The state of each node now. */
  states(): Map<string, Status> {
    return new Map(this.parts.map((part) => [part.node.id, this.state(part)]));
  }

  record(): Run {
    const { status } = this;
    const over = this.endedAt ?? this.started + this.held + (this.parts.at(-1)?.end ?? 0);
    const time = (ms: number) => new Date(this.started + ms).toISOString();
    return {
      id: this.id,
      ...this.about,
      workflow_name: this.workflow.name,
      workflow: this.workflow,
      params: {},
      status,
      created_at: time(0),
      finished_at: status === 'running' || status === 'paused' ? null : new Date(over).toISOString(),
      error: status !== 'stopped' ? null : this.outOfTokens ? SimulatedRun.NO_TOKENS : 'stopped by lena',
      usage: status === 'succeeded' ? this.figures.usage : null,
      can_continue: this.canContinue && !this.figures.version,
      nodes: this.parts.map((part) => {
        const state = this.state(part);
        const done = state === 'succeeded';
        const counts = part.asks && status !== 'succeeded' ? { total: this.rows, answered: this.answers(part), last_answer_at: state === 'running' ? new Date().toISOString() : null } : {};
        return {
          node_id: part.node.id,
          node_type: part.node.type,
          status: state,
          attempts: state === 'pending' || state === 'skipped' ? 0 : 1,
          duration_s: done ? (part.end - part.start) / 1000 : null,
          started_at: state === 'pending' || state === 'skipped' ? null : time(part.start),
          finished_at: done ? time(part.end) : null,
          outputs: done ? SampleRun.outputs(part.node, this.figures) : null,
          error_type: null,
          error_message: null,
          ...counts,
        } as NodeRun;
      }),
    } as Run;
  }

  /** The answers of a node so far, as the run page reads them. */
  answersOf(nodeId: string, after: number): { id: number; item_id: string; rerun: number; row: Record<string, unknown> }[] {
    const part = this.parts.find((item) => item.node.id === nodeId);
    if (!part) return [];
    const rows = ((SampleRun.outputs(part.node, this.figures) as { predictions?: { rows: { item_id: string }[] } } | null)?.predictions?.rows ?? []).slice(0, this.answers(part));
    return rows.map((row, index) => ({ id: index + 1, item_id: row.item_id, rerun: 0, row: { ...row } })).filter((answer) => answer.id > after);
  }

  /** When the tokens end, on the clock of the run. */
  private get limitAt(): number {
    const first = this.parts.find((part) => part.asks);
    const open = this.rows - this.kept;
    return !first || this.most >= open ? Infinity : first.start + ((first.end - first.start) * this.most) / open;
  }

  private get outOfTokens(): boolean {
    return this.stoppedAt === null && (this.pausedAt ?? Date.now()) - this.started - this.held >= this.limitAt;
  }

  /** When the run ended before its last node; null: it did not. */
  private get endedAt(): number | null {
    return this.stoppedAt ?? (this.outOfTokens ? this.started + this.held + this.limitAt : null);
  }

  private get elapsed(): number {
    return (this.endedAt ?? this.pausedAt ?? Date.now()) - this.started - this.held;
  }

  private state(part: Part): Status {
    if (this.elapsed >= part.end) return 'succeeded';
    if (this.endedAt !== null) return 'skipped';
    return this.elapsed >= part.start && this.pausedAt === null ? 'running' : 'pending';
  }

  private answers({ start, end }: Part): number {
    const share = Math.min(1, Math.max(0, (this.elapsed - start) / (end - start)));
    return share === 0 ? 0 : this.kept + Math.floor((this.rows - this.kept) * share);
  }

  /** The nodes in an order in which each one has its inputs. */
  private static order({ nodes, edges = [] }: Workflow): Workflow['nodes'] {
    const done = new Set<string>();
    const sorted: Workflow['nodes'] = [];
    while (sorted.length < nodes.length) {
      const next = nodes.filter((node) => !done.has(node.id) && edges.every((edge) => edge.target !== node.id || done.has(edge.source)));
      // A circle cannot run; it still shows.
      for (const node of next.length ? next : nodes.filter((item) => !done.has(item.id))) {
        done.add(node.id);
        sorted.push(node);
      }
    }
    return sorted;
  }
}
