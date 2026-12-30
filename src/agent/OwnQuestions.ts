import type { GateSettingsView } from '../api/types';
import { Wilson } from '../help/Wilson';
import { t } from '../i18n';

/** What the gates of an agent ask: its own dataset, or nothing. */
export class OwnQuestions {
  constructor(
    readonly dataset: string | null,
    /** The questions; for code review the lines with an issue, as the gate counts those. */
    readonly rows: number,
    /** With fewer a gate does not start: it could not say PASS. */
    readonly least: number,
    /** The highest limit of the gate, from 0 to 1. */
    readonly strictest = 0,
    readonly countsLines = false,
    /** How much worse than the live version is still good; null: no comparison. */
    readonly margin: number | null = null,
  ) {}

  static of(view: GateSettingsView): OwnQuestions {
    return new OwnQuestions(OwnQuestions.nameOf(view), view.dataset_samples ?? view.dataset_rows ?? 0, view.min_rows, view.strictest, view.counts_lines, view.settings.margin ?? view.suite_margin ?? null);
  }

  /** "name@number", without the note that the server adds to a dataset that is followed by name. */
  static nameOf(view: GateSettingsView): string | null {
    return view.dataset?.split(' ')[0] ?? null;
  }

  get none(): boolean {
    return this.dataset === null;
  }

  get few(): boolean {
    return !this.none && this.rows < this.least;
  }

  /** The same in a few words, for the state of a version. */
  get short(): string {
    return this.none ? t('No questions yet.') : this.count;
  }

  /** What the user has to know before a gate; null: the questions are enough. */
  get warning(): string | null {
    if (this.none) return t('The gate cannot start yet. It asks the agent your questions and compares the answers, and this agent has no questions.');
    if (this.few) return `${this.count} ${t('With so few, the gate does not start. Add {0} more.', this.least - this.rows)}`;
    return null;
  }

  /** Why the gate needs this many, in numbers. */
  get reason(): string {
    const percent = (right: number) => OwnQuestions.percent(Wilson.interval(right, right).lower);
    const before = this.least - 1;
    if (this.margin && this.least > this.forRates && this.least === OwnQuestions.pairs(this.margin))
      return t('The gate has to show that the version is at most {0} points worse than the live one. With fewer than {1} questions, not even two perfect versions show it.', Math.round(this.margin * 100), this.least);
    if (!this.countsLines && this.least > this.forRates)
      return t('The gate has to show that 95% of the answers come in time. That needs at least {0} questions.', this.least);
    // A strict limit asks for more than the usual smallest number.
    if (Wilson.interval(before, before).lower < this.strictest)
      return t(
        'Few answers can be right by luck, so the gate uses the lowest rate that they prove. This gate asks for {0}. {1} right answers of {1} prove only {2}. With {3} it is enough.',
        OwnQuestions.percent(this.strictest),
        OwnQuestions.usual,
        percent(OwnQuestions.usual),
        this.least,
      );
    return t(
      'Few answers can be right by luck. 10 right answers of 10 prove only that the agent is right {0} of the time. {1} of {1} prove {2}. So a decision needs at least {1}.',
      percent(10),
      this.least,
      percent(this.least),
    );
  }

  private static readonly usual = 30;
  /** 0.95 ** 59 is the first power under 5%. */
  private static readonly inTime = 59;
  private static readonly Z2 = 1.959964 ** 2;

  /** The questions that the highest limit needs. */
  private get forRates(): number {
    return OwnQuestions.rates(this.strictest);
  }

  /** The questions that show the limit ``strictest`` when every answer is right. */
  static rates(strictest: number): number {
    const limit = Math.min(strictest, 0.999);
    return Math.max(OwnQuestions.usual, Math.ceil((OwnQuestions.Z2 * limit) / (1 - limit)));
  }

  /** What a gate with the usual limits needs, for a page that knows no agent. */
  static get typical(): number {
    return OwnQuestions.pairs(0.05);
  }

  /** The same for one dataset. A code gate has no comparison with the live
   * version: it needs only what shows that 95% of the reviews come in time. */
  static neededBy(fields: string[] | undefined): number {
    return fields?.includes('security_lines') ? OwnQuestions.inTime : OwnQuestions.typical;
  }

  /** The questions that show at most ``margin`` worse when every answer is right. */
  static pairs(margin: number): number {
    return Math.max(OwnQuestions.usual, Math.ceil((OwnQuestions.Z2 * (1 - margin)) / margin));
  }

  private static percent(rate: number): string {
    return t('{0}%', Math.round(rate * 100));
  }

  private get count(): string {
    return this.countsLines ? t('{0} of {1} lines with an issue.', this.rows, this.least) : t('{0} of {1} questions.', this.rows, this.least);
  }
}
