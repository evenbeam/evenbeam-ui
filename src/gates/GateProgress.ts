import type { GateRun, Run } from '../api/types';
import { t } from '../i18n';
import { STEP_NAMES, type GateStep, type StepState } from './GateSteps';

const ROWS = ['dataset_loader'];
const ANSWERS = ['model_ref', 'prompt_template', 'retrieve', 'generate', 'agent_flow', 'code_review_set', 'schema_extract_set', 'schema_probe_set', 'memory_chat_set'];
/** A model that says nothing for so many minutes probably does not answer. */
const SILENT_MIN = 2;
const VERDICT = ['gate', 'report'];

/** The four steps of a gate run, from the states of its workflow nodes. */
export class GateProgress {
  static steps(gate: GateRun, run: Run, live: Record<string, string>): GateStep[] {
    const groups: string[][] = [[], [], [], []];
    for (const node of run.nodes) {
      const status = GateProgress.statusOf(run, node, live);
      groups[GateProgress.stepOf(node.node_type)].push(status);
    }
    const checks = gate.summary?.checks.length;
    const what = [
      gate.resolved?.dataset_sha256 ? t('The rows of the dataset, pinned.') : t('The rows of the suite {0}.', gate.suite),
      gate.baseline ? t('This version and {0} answer each row.', gate.baseline) : t('This version answers each row.'),
      checks ? t('{0} checks read the same answers.', checks) : t('The checks read the same answers.'),
      gate.verdict === null ? t('All checks pass = PASS.') : t(gate.verdict.replaceAll('_', ' ')),
    ];
    const count = GateProgress.answers(run);
    return STEP_NAMES.map((name, index) => ({ name, what: what[index], state: GateProgress.stateOf(groups[index], gate), count: index === 1 ? count : undefined }));
  }

  /** The live state while the run works; after it, the state that the run kept. */
  static statusOf(run: Run, node: Run['nodes'][number], live: Record<string, string>): string {
    return run.finished_at ? node.status : (live[node.node_id] ?? node.status);
  }

  /** The answers of all model nodes together; undefined: the run does not count them. */
  static answers(run: Run): { done: number; total: number } | undefined {
    const counted = run.nodes.filter((node) => node.total);
    if (counted.length === 0) return undefined;
    return { done: counted.reduce((sum, node) => sum + ((node.status === 'succeeded' ? node.total : node.answered) ?? 0), 0), total: counted.reduce((sum, node) => sum + (node.total ?? 0), 0) };
  }

  /** About how long the other answers take, from the pace so far. */
  static leftText(run: Run, { done, total }: { done: number; total: number }, now = Date.now()): string {
    const started = Math.min(...run.nodes.filter((node) => node.total && node.started_at).map((node) => Date.parse(node.started_at!)));
    if (!done || !Number.isFinite(started)) return '';
    const seconds = ((now - started) / 1000 / done) * (total - done);
    return seconds < 90 ? t('about {0} s left', Math.max(5, Math.round(seconds / 5) * 5)) : t('about {0} min left', Math.round(seconds / 60));
  }

  /** Minutes since the last answer of a node that works; 0: an answer came a short time ago. */
  static silentFor(run: Run, now = Date.now()): number {
    const waits = run.nodes.filter((node) => node.status === 'running' && node.total && (node.answered ?? 0) < node.total);
    const last = Math.max(0, ...waits.map((node) => Date.parse(node.last_answer_at ?? node.started_at ?? '') || 0));
    const minutes = last ? Math.floor((now - last) / 60_000) : 0;
    return minutes >= SILENT_MIN ? minutes : 0;
  }

  /** A node that asks the model. */
  static isAnswer(type: string): boolean {
    return ['generate', 'agent_flow', 'code_review_set', 'schema_extract_set', 'schema_probe_set', 'memory_chat_set'].includes(type);
  }

  private static stepOf(type: string): number {
    if (ROWS.includes(type)) return 0;
    if (ANSWERS.includes(type)) return 1;
    return VERDICT.includes(type) ? 3 : 2;
  }

  private static stateOf(statuses: string[], gate: GateRun): StepState {
    if (statuses.includes('failed')) return 'failed';
    if (statuses.length > 0 && statuses.every((status) => status === 'succeeded')) return 'done';
    if (gate.verdict === 'STOPPED') return 'stopped';
    if (gate.verdict !== null) return 'waits';
    return statuses.some((status) => status === 'running' || status === 'succeeded') ? 'runs' : 'waits';
  }
}
