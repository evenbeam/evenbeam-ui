import type { CheckSummary, GateSummary } from '../api/types';
import { rateOf } from '../components/release';
import { t } from '../i18n';

export interface CheckTrack {
  lower: number;
  upper: number;
  min: number;
  max: number;
  threshold?: number | null;
}

/** One check as a number and a track, for its tile. */
export class CheckFigure {
  private constructor(
    readonly value: number | null,
    readonly decimals: number,
    readonly suffix: string,
    readonly track: CheckTrack | null,
  ) {}

  static of(summary: GateSummary, check: CheckSummary): CheckFigure {
    const { observed, threshold } = check;
    const rate = rateOf(summary, check);
    if (check.kind === 'rate' && rate) {
      const min = Math.max(0, Math.min(0.5, rate.lower - 0.05, (threshold ?? 1) - 0.05));
      return new CheckFigure(rate.proportion * 100, 1, '%', { lower: rate.lower, upper: rate.upper, min, max: 1, threshold });
    }
    if (check.kind === 'latency') {
      const seconds = summary.latency?.p95 ?? observed ?? null;
      return new CheckFigure(seconds, 2, ' s', seconds === null ? null : { lower: 0, upper: seconds, min: 0, max: Math.max(seconds, threshold ?? 0) * 1.2 || 1, threshold });
    }
    if (check.kind === 'paired') {
      const difference = check.difference ?? observed ?? null;
      if (difference === null) return new CheckFigure(null, 1, '', null);
      const lower = observed ?? difference;
      const edge = Math.max(0.1, Math.abs(lower), Math.abs(difference), Math.abs(threshold ?? 0)) * 1.1;
      return new CheckFigure(difference * 100, 1, ` ${t('points')}`, { lower, upper: Math.max(lower, difference), min: -edge, max: edge, threshold });
    }
    return new CheckFigure(observed ?? null, 2, '', null);
  }
}
