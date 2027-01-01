import type { ProjectQuota } from '../api/types';
import { t } from '../i18n';

export type SpendTone = 'none' | 'good' | 'low' | 'lower' | 'empty';

interface Limit {
  name: string;
  used: number;
  most: number | null;
}

/** What a person may still use today. Of all the limits, the one that ends first counts. */
export class Spend {
  static readonly INK: Record<SpendTone, string> = { none: 'text-ink', good: 'text-ink', low: 'text-low', lower: 'font-semibold text-lower', empty: 'font-semibold text-fail' };
  static readonly BAR: Record<SpendTone, string> = { none: 'bg-ink-muted', good: 'bg-pass-bar', low: 'bg-low', lower: 'bg-lower', empty: 'bg-fail-bar' };

  readonly used: number;
  private readonly limits: Limit[];

  constructor(quota: ProjectQuota) {
    const own: Limit = { name: t('Your tokens'), used: quota.person.tokens_today, most: quota.person.tokens_per_day ?? null };
    const project: Limit = { name: t('Tokens of the project'), used: quota.tokens_today, most: quota.tokens_per_day ?? null };
    this.limits = [own, project, { name: t('Model requests of the project'), used: quota.requests_today, most: quota.requests_per_day ?? null }];
    this.used = own.most === null ? project.used : own.used;
  }

  /** 0 to 1; null without a limit. */
  get left(): number | null {
    const parts = this.limits.filter((limit) => limit.most !== null).map(({ used, most }) => (most! > 0 ? Math.max(0, most! - used) / most! : 0));
    return parts.length ? Math.min(...parts) : null;
  }

  /** The limit in tokens that ends first; null: no limit in tokens. */
  get tokens(): { used: number; most: number; left: number } | null {
    const limits = this.limits.slice(0, 2).filter((limit) => limit.most !== null);
    if (!limits.length) return null;
    const { used, most } = limits.reduce((least, limit) => (limit.most! - limit.used < least.most! - least.used ? limit : least));
    return { used, most: most!, left: Math.max(0, most! - used) };
  }

  /** Whole percent. The last tokens are 1%: only an empty limit is 0%. */
  get percent(): number | null {
    return this.left === null ? null : this.left > 0 ? Math.max(1, Math.round(this.left * 100)) : 0;
  }

  /** The percent of `tokens`, so that the number and the percent say the same. Nothing left of any limit is 0%. */
  get tokenPercent(): number | null {
    const { tokens, percent } = this;
    if (tokens === null || percent === 0) return percent;
    return tokens.left > 0 ? Math.max(1, Math.round((tokens.left / tokens.most) * 100)) : 0;
  }

  get tone(): SpendTone {
    return Spend.toneOf(this.percent);
  }

  static toneOf(percent: number | null): SpendTone {
    if (percent === null) return 'none';
    return percent > 50 ? 'good' : percent > 25 ? 'low' : percent > 10 ? 'lower' : 'empty';
  }

  /** One line for each limit, for the tooltip. */
  get detail(): string {
    const lines = this.limits.map(({ name, used, most }) => (most === null ? t('{0}: {1} used, no limit', name, used.toLocaleString()) : t('{0}: {1} of {2} used', name, used.toLocaleString(), most.toLocaleString())));
    return [...lines, t('Resets at 00:00 UTC.')].join('\n');
  }

  static cost(value: number): string {
    return value > 0 && value < 0.01 ? t('less than {0}', '$0.01') : `$${value.toFixed(2)}`;
  }
}
