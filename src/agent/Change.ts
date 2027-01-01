import type { Version } from '../api/types';
import { WordDiff } from '../components/WordDiff';
import { t } from '../i18n';
import { formatPercent, formatSeconds } from '../lib/format';
import type { Place } from './ModelPlace';
import type { VersionResults } from './VersionResults';

export interface ChangeLine {
  name: string;
  before: string;
  after: string;
  /** The difference in a few words. */
  note: string;
  tone: 'good' | 'bad' | 'same';
}

/** What is different between two versions: the results, the model and the prompt. */
export class Change {
  static of(before: Version, after: Version, results: VersionResults, places: Place[] = []): ChangeLine[] {
    const rates = [results.rate(before.number)?.rate.proportion, results.rate(after.number)?.rate.proportion];
    const times = [results.p95(before.number), results.p95(after.number)];
    const nameOf = ({ spec }: Version) => `${spec.prompt.name}@${spec.prompt.version ?? '1'}`;
    const place = places.find((item) => item.name === after.spec.model);
    return [
      Change.number(t('Accuracy'), rates, (value) => formatPercent(value, 0), (value) => Change.points(Math.round(value * 100)), 1),
      Change.number('p95', times, formatSeconds, (value) => `${value < 0 ? '-' : '+'}${Math.abs(value).toFixed(2)} s`, -1),
      { name: t('Model'), before: before.spec.model, after: after.spec.model, note: before.spec.model === after.spec.model ? t('the same') : place?.local ? t('local') : (place?.provider ?? ''), tone: 'same' },
      { name: t('Prompt'), before: nameOf(before), after: nameOf(after), note: Change.lines(before, after), tone: 'same' },
    ];
  }

  /** "+3 points" */
  static points(value: number): string {
    return Math.abs(value) === 1 ? t('{0} point', Change.signed(value)) : t('{0} points', Change.signed(value));
  }

  /** "+3", "-29", "0". */
  static signed(value: number): string {
    return value > 0 ? `+${value}` : String(value);
  }

  private static number(name: string, [a, b]: (number | undefined)[], show: (value: number) => string, differ: (value: number) => string, better: 1 | -1): ChangeLine {
    const difference = a === undefined || b === undefined ? undefined : b - a;
    const same = difference !== undefined && show(a!) === show(b!);
    return {
      name,
      before: a === undefined ? '–' : show(a),
      after: b === undefined ? '–' : show(b),
      note: difference === undefined ? '' : same ? t('the same') : differ(difference),
      tone: difference === undefined || same ? 'same' : difference * better > 0 ? 'good' : 'bad',
    };
  }

  private static lines(before: Version, after: Version): string {
    const text = ({ spec }: Version) => `${spec.prompt.system ?? ''}\n${spec.prompt.template}`;
    const count = WordDiff.changedLines(text(before), text(after));
    return count === 0 ? t('the same') : count === 1 ? t('1 line') : t('{0} lines', count);
  }
}
