import type { NodeRun } from '../api/types';
import type { StateTone } from '../components/ui';
import { t } from '../i18n';
import { formatPercent, formatSeconds } from '../lib/format';

type Bag = Record<string, unknown>;
const bag = (value: unknown): Bag => (value && typeof value === 'object' ? (value as Bag) : {});
const count = (value: unknown) => (Array.isArray(value) ? value.length : 0);

/** What a node gave or how far it is, short enough for its card. */
export interface NodeResult {
  text: string;
  /** Green and red only for what a gate decided; other results are plain. */
  tone: StateTone;
  /** 0 to 1 while it asks for answers. */
  done?: number;
}

/** `runs`: all nodes of the run, because the gate node says which rates are good enough. */
export function nodeResult(run: NodeRun, runs: NodeRun[] = [run]): NodeResult | undefined {
  if (run.status === 'failed') return { text: t('failed'), tone: 'bad' };
  if (run.total && run.status !== 'succeeded') {
    const answered = run.answered ?? 0;
    return { text: t('{0} of {1} answers', answered, run.total), tone: 'wait', done: answered / run.total };
  }
  const outputs = run.outputs;
  if (!outputs || run.status !== 'succeeded') return undefined;
  const plain = (text: string): NodeResult => ({ text, tone: 'none' });
  if (outputs.dataset) return plain(t('{0} rows', count(bag(outputs.dataset).items)));
  if (outputs.verdict) {
    const verdict = String(bag(outputs.verdict).verdict ?? '').replaceAll('_', ' ');
    return verdict ? { text: t(verdict), tone: toneOf(verdict) } : undefined;
  }
  const checks = run.node_id.startsWith('baseline_') ? [] : (runs.map((node) => bag(node.outputs?.verdict).checks).find(Array.isArray) ?? []).map(bag);
  if (outputs.latency) {
    const p95 = bag(outputs.latency).p95;
    return typeof p95 === 'number' ? { text: `p95 ${formatSeconds(p95)}`, tone: toneOf(checks.find((check) => check.kind === 'latency')?.verdict) } : undefined;
  }
  const rates = Object.values(outputs).map(bag).filter((value) => typeof value.proportion === 'number');
  if (rates.length) {
    const judged = rates.map((rate) => ({ rate, verdict: checks.find((check) => check.kind === 'rate' && check.name === rate.name)?.verdict }));
    // A node with several rates shows the one that stopped the gate.
    const shown = judged.find((item) => item.verdict === 'FAIL') ?? judged.find((item) => item.verdict && item.verdict !== 'PASS') ?? judged.find((item) => item.rate === outputs.schema_valid) ?? judged[0];
    const { proportion, lower } = shown.rate;
    return { text: t('{0}, sure of {1}', formatPercent(Number(proportion), 0), formatPercent(Number(lower), 0)), tone: toneOf(shown.verdict) };
  }
  if (outputs.predictions) return plain(t('{0} answers', count(bag(outputs.predictions).rows)));
  return undefined;
}

function toneOf(verdict: unknown): StateTone {
  if (verdict === 'PASS') return 'good';
  if (verdict === 'FAIL') return 'bad';
  return verdict ? 'wait' : 'none';
}
