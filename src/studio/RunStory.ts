import type { CheckSummary, GateSummary, LatencySummary, NodeRun, RateSummary, Run } from '../api/types';
import { metricLabel } from '../components/release';
import type { StateTone } from '../components/ui';
import { GateProgress } from '../gates/GateProgress';
import { t } from '../i18n';
import { formatSeconds } from '../lib/format';
import { NodeData } from './NodeData';
import { QuestionsCheck } from './QuestionsCheck';

type Bag = Record<string, unknown>;
const bag = (value: unknown): Bag => (value && typeof value === 'object' ? (value as Bag) : {});

/** An answer that a check did not accept. */
export interface WrongAnswer {
  id: string;
  asked: string;
  expected: string;
  got: string;
}

/** The wrong answers that a check found, and the node that found them. */
export interface WrongAnswers {
  check: string;
  node: string;
  rows: WrongAnswer[];
}

/** What a run does now, or why it ended as it did: read from its nodes. */
export class RunStory {
  constructor(private readonly run: Run) {}

  /** The verdict of the gate node; null: no gate node, or it did not decide. */
  get verdict(): string | null {
    const verdict = this.decision?.verdict;
    return typeof verdict === 'string' ? verdict.replaceAll('_', ' ') : null;
  }

  static tone(verdict: string | null | undefined): StateTone {
    if (verdict === 'PASS') return 'good';
    if (verdict === 'FAIL') return 'bad';
    return verdict ? 'wait' : 'none';
  }

  /** The figures behind the verdict; null: no gate node decided. */
  summary(): GateSummary | null {
    if (!this.decision) return null;
    // The nodes of the live version in a comparison are not what the gate tests.
    const outputs = this.run.nodes.filter((node) => !node.node_id.startsWith('baseline_')).flatMap((node) => Object.values(node.outputs ?? {}).map(bag));
    const checks = (this.decision.checks as (CheckSummary & { details?: Bag })[] | undefined) ?? [];
    return {
      cut_answers: 0,
      rates: outputs.filter((value) => typeof value.proportion === 'number') as unknown as RateSummary[],
      latency: (outputs.find((value) => typeof value.p95 === 'number' && 'samples_s' in value) as unknown as LatencySummary) ?? null,
      checks: checks.map((check) => ({ ...check, difference: check.details?.difference as number | undefined, n_needed: check.details?.n_needed as number | undefined })),
    };
  }

  /** Why the run ended like this, in one line. */
  reason(): string {
    const broken = this.run.nodes.find((node) => node.status === 'failed');
    if (broken) return `${broken.node_id}: ${broken.error_message ?? t('failed')}`;
    if (this.run.status === 'failed') return this.run.error ?? '';
    const checks = this.summary()?.checks ?? [];
    const open = checks.filter((check) => check.verdict !== 'PASS');
    if (open.length === 0) return checks.length ? t('All {0} checks passed.', checks.length) : '';
    const failed = open.filter((check) => check.verdict === 'FAIL');
    if (failed.length > 0) return t('{0} of {1} checks did not pass: {2}.', failed.length, checks.length, failed.map((check) => metricLabel(check.name)).join(', '));
    const [short] = open;
    const wanted = this.wanted(short);
    return wanted && short.n < wanted ? t('{0} has {1} answers, the gate asks for {2}.', metricLabel(short.name), short.n, wanted) : t('Too few answers to decide: {0}.', open.map((check) => metricLabel(check.name)).join(', '));
  }

  /** The answers that made the checks fail. */
  wrong(): WrongAnswers[] {
    const lines = (this.run.workflow.edges ?? []).map((edge) => ({ source: edge.source, sourceHandle: edge.source_port, target: edge.target, targetHandle: edge.target_port }));
    const data = new NodeData(this.run.nodes, lines);
    const asked = this.questions();
    const failed = new Set((this.summary()?.checks ?? []).filter((check) => check.verdict !== 'PASS').map((check) => check.name));
    return this.run.nodes.flatMap((node): WrongAnswers[] => {
      const name = bag(node.outputs?.rate).name;
      const passed = bag(bag(node.outputs?.scores).passed);
      if (typeof name !== 'string' || !failed.has(name) || node.node_id.startsWith('baseline_')) return [];
      const [given] = data.inputs(node.node_id, [{ name: 'predictions', type: 'predictions' }]);
      const answers = ((bag(given?.value).rows as Bag[] | undefined) ?? []).filter((row) => !row.rerun && passed[String(row.item_id)] === false);
      const rows = answers.map((row) => ({ id: String(row.item_id), asked: asked.get(String(row.item_id)) ?? '', expected: NodeData.text(row.expected), got: NodeData.text(row.output ?? row.error) }));
      return rows.length ? [{ check: name, node: node.node_id, rows }] : [];
    });
  }

  /** What an open run does now: its state in a word, and how far it is. */
  static now(run: Run | undefined, now = Date.now()): { text: string; tone: StateTone; line: string } {
    if (!run) return { text: t('STARTING'), tone: 'wait', line: '' };
    if (run.status === 'queued') return { text: t('QUEUED'), tone: 'none', line: t('Other runs go first. It starts by itself.') };
    const count = GateProgress.answers(run);
    const answers = count ? t('{0} of {1} answers', count.done, count.total) : '';
    if (run.status === 'paused') return { text: t('PAUSED'), tone: 'none', line: answers };
    const silent = GateProgress.silentFor(run, now);
    if (silent > 0) return { text: t('NO ANSWER'), tone: 'bad', line: t('{0} · the model says nothing for {1} min. Wait, or stop the run. Its answers stay.', answers, silent) };
    return { text: t('RUNNING'), tone: 'wait', line: RunStory.progress(run.created_at, count?.done, count?.total, now) };
  }

  /** How far a run is and for how long it works, e.g. "45 of 80 answers · 4 m 50 s". */
  static progress(started: string, answered: number | null | undefined, total: number | null | undefined, now = Date.now()): string {
    const seconds = Math.max(0, Math.round((now - Date.parse(started)) / 1000));
    return [total ? t('{0} of {1} answers', answered ?? 0, total) : t('no answer yet'), seconds < 60 ? `${seconds} s` : formatSeconds(seconds)].join(' · ');
  }

  private get decision(): Bag | undefined {
    const verdict = this.run.nodes.find((node: NodeRun) => node.node_type === 'gate')?.outputs?.verdict;
    return verdict ? bag(verdict) : undefined;
  }

  /** How many answers the gate node asks for before it decides. */
  private wanted(check: CheckSummary): number {
    const config = (type: string) => this.run.workflow.nodes.find((node) => node.type === type)?.config as Bag | undefined;
    const gate = bag(config('gate'));
    const least = check.kind === 'latency' ? gate.min_n_latency : gate.min_n_rate;
    // The same number as before the run.
    return Math.max(Number(least ?? 0), QuestionsCheck.needs(gate, config('compare_paired')).least);
  }

  private questions(): Map<string, string> {
    const items = this.run.nodes.flatMap((node) => (bag(node.outputs?.dataset).items as Bag[] | undefined) ?? []);
    return new Map(items.map((item) => [String(item.id), NodeData.text(Object.values(bag(item.fields))[0])]));
  }
}
