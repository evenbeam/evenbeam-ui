import type { GateRun } from '../api/types';

/** The newest finished gate of A and of B that ran the same suite. */
export function latestPair(a: GateRun[], b: GateRun[]): [GateRun, GateRun] | null {
  const done = (gates: GateRun[]) => gates.filter((gate) => gate.verdict !== null).sort((x, y) => y.created_at.localeCompare(x.created_at));
  for (const gate of done(a)) {
    const match = done(b).find((other) => other.suite === gate.suite);
    if (match) return [gate, match];
  }
  return null;
}
