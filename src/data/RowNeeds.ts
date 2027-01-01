import { useQueries } from '@tanstack/react-query';
import { OwnQuestions } from '../agent/OwnQuestions';
import { gateSettingsQuery, useRecentGates } from '../api/queries';
import type { AssetRecord, GateRun } from '../api/types';

export interface RowNeed {
  rows: number;
  needed: number;
  /** The newest finished gate that asked these rows. */
  gate?: GateRun;
}

const GATES = 200;

/** How many rows each dataset has for a gate. The agent that uses it says how many it needs. */
export function useRowNeeds(assets: AssetRecord[]): Map<number, RowNeed> {
  const gates = useRecentGates(GATES).data ?? [];
  const agents = [...new Set(assets.flatMap((asset) => asset.used_by?.slice(0, 1) ?? []))];
  const settings = useQueries({ queries: agents.map((ref) => gateSettingsQuery(...(ref.split('@')[0].split('/') as [string, string]))) });
  return new Map(
    assets.map((asset) => {
      const view = settings[agents.indexOf(asset.used_by?.[0] ?? '')]?.data;
      const used = view && OwnQuestions.of(view);
      const gate = gates.find((item) => item.verdict !== null && item.own_data !== false && item.version.startsWith(`${asset.project}/`) && item.dataset?.startsWith(`${asset.name}@`));
      return [asset.id, { rows: asset.latest?.rows ?? 0, needed: used && !used.none && !used.countsLines ? used.least : OwnQuestions.neededBy(asset.latest?.fields), gate }];
    }),
  );
}
