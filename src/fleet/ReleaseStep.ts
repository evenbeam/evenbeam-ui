import type { StateTone } from '../components/ui';
import { t } from '../i18n';
import type { AgentRelease } from './AgentRelease';

export type StepLook = 'done' | 'now' | 'bad' | 'open';
/** The way of a version, in order. */
export const STEPS = [t('Version'), t('Questions'), t('Gate'), t('Candidate'), t('Live')];

/** Where an agent is on its way to live, and what a person does next. */
export class ReleaseStep {
  private constructor(
    readonly word: string,
    readonly tone: StateTone,
    /** How many steps are done; the next one is open, waits or went wrong. */
    private readonly done: number,
    private readonly look: StepLook,
    readonly action: string,
    readonly to: string,
    /** Work for a person: the filter and the amber button count it. */
    readonly waits: boolean,
  ) {}

  get looks(): StepLook[] {
    return STEPS.map((_, index) => (index < this.done ? 'done' : index === this.done ? this.look : 'open'));
  }

  /** Live versions that fail come first, then the work for a person, then the failed ones. */
  private get rank(): number {
    if (this.tone === 'bad' && this.waits) return 0;
    if (this.waits) return this.done >= 4 && this.tone === 'wait' ? 1 : 2;
    return this.tone === 'bad' ? 3 : this.done === 5 ? 5 : 4;
  }

  static byWork(agents: AgentRelease[]): AgentRelease[] {
    return [...agents].sort((a, b) => ReleaseStep.of(a).rank - ReleaseStep.of(b).rank || a.key.localeCompare(b.key));
  }

  static of(agent: AgentRelease): ReleaseStep {
    const { head, next, state } = agent;
    const page = `/agents/${agent.key}`;
    const gateOf = (gate: { id: number } | null | undefined) => (gate ? `/gates/${gate.id}` : `${page}?tab=gates`);
    if (state === 'fails') return new ReleaseStep(t('LIVE FAILS'), 'bad', 4, 'bad', t('See why'), gateOf(head.gate), true);
    if (state === 'approve') return new ReleaseStep(t('TO APPROVE'), 'wait', 4, 'now', t('Decide'), `${page}?v=${next.number}`, true);
    if (next !== head || state === 'offline') {
      const gate = next.gate;
      if (!gate) return new ReleaseStep(t('NO GATE YET'), 'none', 2, 'now', t('Run a gate'), `${page}?v=${next.number}&tab=gates`, false);
      if (gate.verdict === null || gate.verdict === undefined) return new ReleaseStep(t('RUNNING'), 'wait', 2, 'now', t('Open'), gateOf(gate), false);
      if (gate.verdict === 'NOT_ENOUGH_DATA') return new ReleaseStep(t('NOT ENOUGH DATA'), 'none', 2, 'now', t('Add questions'), `${page}?tab=datasets`, true);
      if (gate.verdict === 'PASS') return new ReleaseStep(t('PASS'), 'good', 3, 'now', t('Decide'), `${page}?v=${next.number}`, true);
      return new ReleaseStep(t(gate.verdict.replaceAll('_', ' ')), 'bad', 2, 'bad', t('See why'), gateOf(gate), false);
    }
    if (state === 'running') return new ReleaseStep(t('RUNNING'), 'wait', 4, 'now', t('Open'), gateOf(head.gate), false);
    if (state === 'unchecked') return new ReleaseStep(t('NOT CHECKED'), 'late', 4, 'now', t('Review'), page, true);
    if (state === 'close') return new ReleaseStep(t('CLOSE TO LIMIT'), 'wait', 5, 'done', t('Open'), page, false);
    return new ReleaseStep(t('LIVE'), 'good', 5, 'done', t('Open'), page, false);
  }
}
