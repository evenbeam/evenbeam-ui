import type { Suite } from '../api/types';
import { OwnQuestions } from '../agent/OwnQuestions';
import { metricLabel } from '../components/release/metrics';
import { t } from '../i18n';

export type LimitWord = '' | 'new' | 'stricter' | 'looser' | 'removed';

export interface Limit {
  id: string;
  name: string;
  /** Undefined: the check is not in the draft. */
  value: number | undefined;
  before: number | undefined;
  word: LimitWord;
}

const RATES = ['json_valid', 'schema_valid', 'enum_valid', 'match', 'determinism', 'security_recall', 'finding_precision'] as const;
type Rate = (typeof RATES)[number];

/** The limits of an own gate beside those of the gate it comes from. */
export class Limits {
  static readonly TIME = 'latency';
  static readonly MARGIN = 'vs_baseline';

  static of(suite: Suite, base: Suite | null | undefined): Limit[] {
    const ids = [...RATES, Limits.TIME, Limits.MARGIN, 'judge', 'service'];
    return ids.flatMap((id) => {
      const value = Limits.read(suite, id);
      const before = base ? Limits.read(base, id) : undefined;
      if (value === undefined && before === undefined) return [];
      return [{ id, name: Limits.label(id, suite), value, before, word: Limits.word(id, value, before) }];
    });
  }

  /** The suite with one limit changed; undefined takes the check out. */
  static with(suite: Suite, id: string, value: number | undefined): Suite {
    if (id === 'judge') return { ...suite, judge: value === undefined || !suite.judge ? null : { ...suite.judge, min_ci_lower: value } };
    if (id === 'service') return { ...suite, service: value === undefined || !suite.service ? null : { ...suite.service, min_ci_lower: value } };
    const check = value === undefined ? null : id === Limits.TIME ? { p95_max_s: value } : id === Limits.MARGIN ? { ...suite.checks.vs_baseline, margin: value } : { min_ci_lower: value };
    return { ...suite, checks: { ...suite.checks, [id]: check } };
  }

  /** One step stricter or looser, inside the values that make sense. */
  static step(id: string, value: number, by: 1 | -1): number {
    if (id === Limits.TIME) return Limits.inside(id, Math.round(value) + by);
    if (id === Limits.MARGIN) return Limits.inside(id, value + by * 0.01);
    // The next multiple of 0.05: 0.95 goes up to 0.99, and 0.99 goes down to 0.95 again.
    const steps = Math.round(value * 100) / 5;
    return Limits.inside(id, (by > 0 ? Math.floor(steps) + 1 : Math.ceil(steps) - 1) * 0.05);
  }

  static range(id: string): [least: number, most: number] {
    return id === Limits.TIME ? [1, 300] : id === Limits.MARGIN ? [0, 0.5] : [0.5, 0.99];
  }

  /** The questions that one limit needs, when every answer is right. */
  static rowsFor(id: string, value: number): number {
    if (id === Limits.TIME) return OwnQuestions.inTime;
    // No margin at all: no number of questions shows it, so the usual smallest one counts.
    if (id === Limits.MARGIN) return value > 0 ? OwnQuestions.pairs(value) : OwnQuestions.rates(0);
    return OwnQuestions.rates(value);
  }

  /** The questions that all limits need together. */
  static rows(limits: Limit[]): number {
    return Math.max(0, ...limits.flatMap(({ id, value }) => (value === undefined ? [] : [Limits.rowsFor(id, value)])));
  }

  /** The nearest value that makes sense. */
  static inside(id: string, value: number): number {
    const [least, most] = Limits.range(id);
    return Math.max(least, Math.min(most, Math.round(value * 100) / 100));
  }

  static sign(id: string): string {
    return id === Limits.TIME || id === Limits.MARGIN ? '≤' : '≥';
  }

  /** The limit as a person says it: "75%", "10 s", "5 points". */
  static words(id: string, value: number): string {
    if (id === Limits.TIME) return `${value} s`;
    return id === Limits.MARGIN ? t('{0} points', Math.round(value * 100)) : t('{0}%', Math.round(value * 100));
  }

  static show(id: string, value: number): string {
    return id === Limits.TIME ? `${Limits.sign(id)} ${value} s` : `${Limits.sign(id)} ${value.toFixed(2)}`;
  }

  private static read(suite: Suite, id: string): number | undefined {
    if (id === 'judge') return suite.judge?.min_ci_lower;
    if (id === 'service') return suite.service?.min_ci_lower;
    if (id === Limits.TIME) return suite.checks.latency?.p95_max_s;
    if (id === Limits.MARGIN) return suite.checks.vs_baseline ? (suite.checks.vs_baseline.margin ?? 0) : undefined;
    return suite.checks[id as Rate]?.min_ci_lower;
  }

  private static label(id: string, suite: Suite): string {
    if (id === 'judge') return suite.judge ? t('Judge {0}', suite.judge.model) : t('Judge');
    if (id === 'service') return suite.service ? t('Own service {0}', suite.service.name) : t('Own service');
    return metricLabel(id);
  }

  private static word(id: string, value: number | undefined, before: number | undefined): LimitWord {
    if (before === undefined) return 'new';
    if (value === undefined) return 'removed';
    if (Math.abs(value - before) < 0.0001) return '';
    const lowerIsStricter = id === Limits.TIME || id === Limits.MARGIN;
    return value > before !== lowerIsStricter ? 'stricter' : 'looser';
  }
}
