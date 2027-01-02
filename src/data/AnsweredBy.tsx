import { Check, X } from 'lucide-react';
import { useRecentGates, useRun } from '../api/queries';
import type { AssetDetail, GateRun, Run } from '../api/types';
import { t } from '../i18n';

const GATES = 200;
const SHOWN = 3;
const LONGEST = 24;

/** What the last versions answered to one row: a wrong expected answer shows here. */
export function AnsweredBy({ asset, row }: { asset: AssetDetail; row: unknown }) {
  const gates = (useRecentGates(GATES).data ?? []).filter((gate) => gate.verdict !== null && gate.run_id && gate.dataset?.startsWith(`${asset.name}@`) && gate.version.startsWith(`${asset.project}/`));
  // The newest gate of each version.
  const newest = gates.filter((gate, index) => gates.findIndex((other) => other.version === gate.version) === index).slice(0, SHOWN);
  if (row === undefined || row === null || newest.length === 0) return null;
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {t('Answered by')}
      {[...newest].reverse().map((gate) => (
        <OneAnswer key={gate.id} gate={gate} row={String(row)} />
      ))}
    </span>
  );
}

function OneAnswer({ gate, row }: { gate: GateRun; row: string }) {
  const answer = GateAnswer.of(useRun(gate.run_id).data, row);
  if (!answer) return null;
  return (
    <span className="inline-flex items-center gap-1 text-ink">
      {answer.right ? <Check aria-label={t('Right')} className="size-3.5 text-done" /> : <X aria-label={t('Wrong')} className="size-3.5 text-fail-bar" />}v{gate.version.split('@v')[1]} {answer.text}
    </span>
  );
}

/** The answer of a gate to one row, from what its run kept. */
class GateAnswer {
  static of(run: Run | undefined, row: string): { text: string; right: boolean } | null {
    const own = (run?.nodes ?? []).filter((node) => !node.node_id.startsWith('baseline_')).map((node) => node.outputs as Record<string, { rows?: { item_id: string; rerun: number; output?: string | null }[]; passed?: Record<string, boolean> }> | null);
    const passed = own.map((outputs) => outputs?.scores?.passed).find(Boolean);
    const found = own.flatMap((outputs) => outputs?.predictions?.rows ?? []).find((item) => item.item_id === row && !item.rerun);
    if (!found || passed?.[row] === undefined) return null;
    const text = (found.output ?? '').trim().replaceAll(/\s+/g, ' ');
    return { text: text.length > LONGEST ? `${text.slice(0, LONGEST)}…` : text, right: passed[row] };
  }
}
