import type { NodeRun, Run } from '../api/types';
import { t } from '../i18n';
import { GateProgress } from '../gates/GateProgress';
import { RunAnswers } from './RunAnswers';
import { stageOf } from './stages';
import type { NodeDescription } from '../api/types';

/** One bar of the time picture: from ``start`` to ``end`` in seconds of the run. */
export interface TimeBar {
  name: string;
  start: number;
  end: number;
  colour: string;
  note: string;
}

const BLUE = '#60a5fa';
const PINK = '#f472b6';
const VIOLET = '#a78bfa';
const GREEN = '#4ade80';
const AMBER = '#f59e0b';

/** Where the time of a run went, in the order of the work. */
export class RunTimes {
  readonly bars: TimeBar[];
  readonly total: number;

  constructor(
    private readonly run: Run,
    private readonly specs: NodeDescription[],
    now = Date.now(),
  ) {
    const started = run.nodes.filter((node) => node.started_at);
    const zero = Math.min(...started.map((node) => Date.parse(node.started_at!)));
    const second = (at: string | null | undefined) => ((at ? Date.parse(at) : now) - zero) / 1000;
    const end = (node: NodeRun) => (node.finished_at ? second(node.finished_at) : node.duration_s != null ? second(node.started_at) + node.duration_s : second(run.finished_at));
    const group = (name: string, nodes: NodeRun[], colour: string, note = ''): TimeBar[] =>
      nodes.length ? [{ name, start: Math.min(...nodes.map((node) => second(node.started_at))), end: Math.max(...nodes.map(end)), colour, note }] : [];
    const stage = (key: string) => started.filter((node) => this.stageOf(node) === key);
    const asks = stage('answer').filter((node) => GateProgress.isAnswer(node.node_type));
    const checks = stage('check');
    const load = this.loadSeconds();
    const answers = asks.flatMap((node): TimeBar[] => {
      const [bar] = group(node.node_id.startsWith('baseline_') ? t('Answers of the live version') : t('Answers'), [node], VIOLET, this.calls(node));
      if (!load || node !== asks[0]) return [bar];
      const ready = Math.min(bar.end, bar.start + load);
      return [
        { name: t('Model starts'), start: bar.start, end: ready, colour: PINK, note: t('it was asleep') },
        { ...bar, start: ready },
      ];
    });
    this.bars = [
      ...group(t('Questions'), stage('data').filter((node) => node.node_type === 'dataset_loader'), BLUE, this.rows()),
      ...stage('answer').filter((node) => !asks.includes(node)).flatMap((node) => group(this.specs.find((spec) => spec.type === node.node_type)?.title ?? node.node_id, [node], AMBER)),
      ...answers,
      ...group(checks.length === 1 ? t('1 check') : t('{0} checks', checks.length), checks, GREEN),
      ...group(t('Gate and report'), stage('decide'), AMBER),
    ];
    this.total = Math.max(0, ...this.bars.map((bar) => bar.end));
  }

  private stageOf(node: NodeRun): string {
    const spec = this.specs.find((item) => item.type === node.node_type);
    return spec ? stageOf(spec) : '';
  }

  private rows(): string {
    const items = this.run.nodes.flatMap((node) => ((node.outputs?.dataset as { items?: unknown[] } | undefined)?.items ?? [])).length;
    return items ? t('{0} rows', items) : '';
  }

  private calls(node: NodeRun): string {
    const config = this.run.workflow.nodes.find((item) => item.id === node.node_id)?.config ?? {};
    const predictions = node.outputs?.predictions as { rows?: unknown[] } | undefined;
    const calls = predictions?.rows?.length ?? node.answered ?? 0;
    return calls ? t('{0} calls, {1} at a time', calls, Number(config.concurrency ?? 4)) : '';
  }

  /** How long the model needed to get into memory. */
  private loadSeconds(): number {
    const rows = (RunAnswers.node(this.run)?.outputs?.predictions as { rows?: { load_s?: number }[] } | undefined)?.rows ?? [];
    return Math.max(0, ...rows.map((row) => row.load_s ?? 0));
  }
}
