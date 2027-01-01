import type { GateRun, PromptUse } from '../api/types';
import { AgentRelease, type HeadlineRate } from '../fleet/AgentRelease';

/** What the gates measured for the agent versions that use a prompt. */
export class PromptResults {
  constructor(private readonly gates: GateRun[]) {}

  /** The newest measured rate of an agent version. */
  of(ref: string): HeadlineRate | undefined {
    const gate = this.gates.find((item) => item.version === ref && item.own_data !== false && AgentRelease.rateOf(item.summary));
    return gate && AgentRelease.rateOf(gate.summary);
  }

  modelOf(ref: string): string | undefined {
    return this.gates.find((item) => item.version === ref)?.resolved?.candidate.name;
  }

  /** The use with the highest measured rate. */
  best(uses: PromptUse[]): { use: PromptUse; rate: HeadlineRate } | undefined {
    return uses
      .flatMap((use) => {
        const rate = this.of(use.ref);
        return rate ? [{ use, rate }] : [];
      })
      .sort((a, b) => b.rate.rate.proportion - a.rate.rate.proportion)[0];
  }
}
