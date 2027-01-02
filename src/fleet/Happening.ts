import type { AuditEntry, GateRun } from '../api/types';
import { t } from '../i18n';

/** An entry of the log as a sentence. {0} is the person, {1} the thing, {2} a detail. */
const SENTENCES: Record<string, string> = {
  'gate.run': t('{0} ran a gate of {1}'),
  'gate.comparison': t('{0} compared gates of {1}'),
  'version.create': t('{0} made {1}'),
  'version.rollback': t('{0} went back to {1}'),
  'agent.create': t('{0} registered {1}'),
  'agent.gate_settings': t('{0} changed the limits of {1}'),
  'asset.create': t('{0} added {1}'),
  'asset.version': t('{0} made a new version of {1}'),
  'asset.official': t('{0} made {1} official'),
  'dataset.official': t('{0} made {1} official'),
  'prompt.create': t('{0} wrote the prompt {1}'),
  'prompt.version': t('{0} changed the prompt {1}'),
  'suite.propose': t('{0} proposes the gate {1}'),
  'suite.publish': t('{0} accepted the gate {1}'),
  'revalidation.night': t('The nightly check ran: {1}'),
};
const STAGES: Record<string, string> = {
  candidate: t('{0} made {1} a candidate'),
  production: t('{0} put {1} live'),
  retired: t('{0} retired {1}'),
  dev: t('{0} took {1} back to dev'),
};

/** One thing that happened in the project, in the words of a person. */
export class Happening {
  private readonly thing: string;

  private constructor(
    readonly entry: AuditEntry,
    private readonly gates: GateRun[],
  ) {
    // "version:support/refund-bot@v2" -> "refund-bot v2"
    const target = entry.target.replace(/^[a-z_]+:/, '');
    this.thing = (target.includes('/') ? target.slice(target.indexOf('/') + 1) : target).replace('@', ' ');
  }

  /** The entries that say something about the work. The others are in the audit log. */
  static of(entries: AuditEntry[], gates: GateRun[]): Happening[] {
    return entries.filter((entry) => entry.action in SENTENCES || entry.action === 'version.stage').map((entry) => new Happening(entry, gates));
  }

  /** The sentence in parts, so that the thing can be bold. */
  get parts(): { text: string; strong: boolean }[] {
    const parts = this.sentence.split(/(\{\d\})/).filter(Boolean);
    const said = parts.map((part) => {
      if (part === '{0}') return { text: this.entry.actor ?? t('The system'), strong: false };
      if (part === '{1}') return { text: this.thing, strong: true };
      return { text: part, strong: false };
    });
    return this.verdict ? [...said, { text: `: ${this.verdict}`, strong: false }] : said;
  }

  private get sentence(): string {
    if (this.entry.action !== 'version.stage') return SENTENCES[this.entry.action];
    const to = (this.entry.detail as { to?: string }).to;
    return STAGES[to ?? (this.entry.reason.startsWith('candidate') ? 'candidate' : 'production')] ?? STAGES.production;
  }

  /** How the gate of a "gate.run" entry ended. */
  private get verdict(): string | undefined {
    if (this.entry.action !== 'gate.run') return undefined;
    const run = (this.entry.detail as { run_id?: string }).run_id;
    const version = this.entry.target.replace(/^version:/, '');
    const gate = run ? this.gates.find((item) => item.run_id === run) : this.gates.find((item) => item.version === version);
    return gate?.verdict ? t(gate.verdict.replaceAll('_', ' ')) : undefined;
  }
}
