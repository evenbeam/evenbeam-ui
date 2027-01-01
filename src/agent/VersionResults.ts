import type { GateRun, Version } from '../api/types';
import { AgentRelease, type HeadlineRate } from '../fleet/AgentRelease';

/** The newest result of each version of one agent, from all its gates. */
export class VersionResults {
  private readonly byNumber = new Map<number, GateRun[]>();

  constructor(
    readonly versions: Version[],
    gates: GateRun[],
  ) {
    // A gate on sample questions, from before v1.1, is not a result of the agent.
    for (const gate of gates.filter((item) => item.own_data !== false).sort((a, b) => b.id - a.id)) {
      const number = VersionResults.numberOf(gate);
      this.byNumber.set(number, [...(this.byNumber.get(number) ?? []), gate]);
    }
  }

  static numberOf(gate: GateRun): number {
    return Number(gate.version.split('@v')[1]);
  }

  /** The newest gate of a version, also one that runs. */
  newest(number: number): GateRun | undefined {
    return this.byNumber.get(number)?.[0];
  }

  /** The newest gate with figures. */
  measured(number: number): GateRun | undefined {
    return this.byNumber.get(number)?.find((gate) => gate.summary);
  }

  rate(number: number): HeadlineRate | undefined {
    return AgentRelease.rateOf(this.measured(number)?.summary);
  }

  p95(number: number): number | undefined {
    return this.measured(number)?.summary?.latency?.p95;
  }

  get rates(): (HeadlineRate | undefined)[] {
    return this.versions.map((version) => this.rate(version.number));
  }

  /** The version that the work is about: the candidate, a newer one than the live one, or the live one. */
  static inWork(versions: Version[]): Version | undefined {
    const live = versions.find((version) => version.stage === 'production');
    return versions.find((version) => version.stage === 'candidate') ?? versions.find((version) => version.stage === 'dev' && version.number > (live?.number ?? 0)) ?? live ?? versions[0];
  }
}
