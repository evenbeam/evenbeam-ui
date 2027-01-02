import type { GateRun, RunSummary } from '../api/types';
import type { StateTone } from '../components/ui';
import { t } from '../i18n';
import { RunStory } from '../studio/RunStory';

const OPEN = ['queued', 'running', 'paused'];

/** A gate, or a try from Studio, that works on an agent version now. */
export class OpenWork {
  private constructor(
    /** "support/triage" */
    readonly agent: string,
    readonly number: number,
    readonly run: RunSummary,
  ) {}

  /** The open work of every agent in the lists, the newest first. */
  static of(runs: RunSummary[], gates: GateRun[]): OpenWork[] {
    const versions = new Map(gates.map((gate) => [gate.id, gate.version]));
    return runs.flatMap((run) => {
      const ref = run.gate_id ? versions.get(run.gate_id) : run.started_from;
      if (!ref || !OPEN.includes(run.status)) return [];
      const [agent, number] = ref.split('@v');
      return [new OpenWork(agent, Number(number), run)];
    });
  }

  get title(): string {
    return this.run.gate_id ? t('Gate #{0} of v{1}', this.run.gate_id, this.number) : t('Studio try of v{0}', this.number);
  }

  get state(): { text: string; tone: StateTone } {
    if (this.run.status === 'queued') return { text: t('QUEUED'), tone: 'none' };
    return this.run.status === 'paused' ? { text: t('PAUSED'), tone: 'none' } : { text: t('RUNNING'), tone: 'wait' };
  }

  get progress(): string {
    if (this.run.status === 'running') return RunStory.progress(this.run.created_at, this.run.answered, this.run.total);
    return this.run.total ? t('{0} of {1} answers', this.run.answered ?? 0, this.run.total) : '';
  }

  /** The page that follows it. */
  get link(): string {
    return this.run.gate_id ? `/gates/${this.run.gate_id}` : `/studio?agent=${this.agent}&v=${this.number}`;
  }
}
