import type { GateSettings, JudgeOpinion, JudgeSample } from '../api/types';

type Kept = NonNullable<GateSettings['judge_agreement']>;

/** The marks of a person beside the verdicts of the judge, for the same answers. */
export class Agreement {
  /** This share must be the same. */
  static readonly SHARE = 0.8;
  /** "Substantial" agreement: Landis and Koch, 1977. */
  static readonly KAPPA = 0.6;

  readonly total: number;
  readonly same: number;
  /** The answers that the person called good. */
  readonly good: number;
  /** Bad answers that the judge called good. */
  readonly missed: number;
  /** Good answers that the judge called bad. */
  readonly strict: number;
  readonly differ: JudgeSample[];

  constructor(samples: JudgeSample[], marks: Record<string, boolean>, opinions: Record<string, JudgeOpinion>) {
    const both = samples.filter((sample) => sample.item_id in marks && opinions[sample.item_id]);
    this.differ = both.filter((sample) => marks[sample.item_id] !== opinions[sample.item_id].good);
    this.total = both.length;
    this.same = both.length - this.differ.length;
    this.good = both.filter((sample) => marks[sample.item_id]).length;
    this.missed = this.differ.filter((sample) => !marks[sample.item_id]).length;
    this.strict = this.differ.length - this.missed;
  }

  get bad(): number {
    return this.total - this.good;
  }

  /** Cohen's kappa: the agreement above luck. Null: every mark is the same, so nothing tells. */
  get kappa(): number | null {
    if (!this.good || !this.bad) return null;
    const judgeGood = this.good - this.strict + this.missed;
    const luck = (this.good * judgeGood + this.bad * (this.total - judgeGood)) / this.total ** 2;
    return (this.same / this.total - luck) / (1 - luck);
  }

  get enough(): boolean {
    return this.total > 0 && this.same >= Agreement.SHARE * this.total && (this.kappa === null || this.kappa >= Agreement.KAPPA);
  }

  kept(model: string, question: string): Kept {
    return { same: this.same, total: this.total, good: this.good, missed: this.missed, model, question };
  }
}
