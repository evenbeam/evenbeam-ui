import { t } from '../i18n';

/** When an answer is right, as the node keeps it. */
export interface RuleConfig {
  name: 'contains' | 'exact' | 'label_set' | 'regex' | 'json_field';
  labels?: string[];
  pattern?: string;
  field?: string;
}

const TOKEN = /(?<![\p{L}\p{N}_.,])-?\d+(?:[.,:/]\d+)*|[\p{L}\p{N}_]+|[^\p{L}\p{N}_\s]/gu;
const PUNCTUATION = new Set('.,;:!?\'"()[]{}*_`’‘“”…-');
const GROUPED = /^-?[1-9]\d{0,2}([.,])\d{3}(\1\d{3})*$/;
const NOT_BEFORE = new Set(['not', 'never', 'isn', 'isnt']);
const NOT_AFTER = new Set(['degil', 'değil']);

/** The rule of the accuracy node in the browser, to try it before a run. The server has the same one in ``eval/scorers.py``; its result counts. */
export class AnswerRule {
  constructor(private readonly rule: RuleConfig) {}

  passes(answer: string, expected: string): boolean {
    return this.why(answer, expected) === null;
  }

  /** Why the answer is wrong, in a few words; null: it is right. */
  why(answer: string, expected: string): string | null {
    const { name, pattern, field } = this.rule;
    if (name === 'regex') return this.matches(answer, pattern || expected);
    if (!expected.trim()) return t('no right answer given');
    const wanted = AnswerRule.words(expected);
    if (name === 'exact') return AnswerRule.same(AnswerRule.words(answer), wanted) ? null : t('another text');
    if (name === 'label_set') return this.oneLabel(answer, wanted);
    if (name === 'contains') return AnswerRule.contains(AnswerRule.words(answer), wanted) ? null : t('the words are not there');
    const value = AnswerRule.json(answer);
    if (!value) return t('no JSON');
    if (!field || !(field in value)) return t('the field is not there');
    const found = value[field];
    return AnswerRule.same(AnswerRule.words(typeof found === 'string' ? found : JSON.stringify(found)), wanted) ? null : t('another value');
  }

  private matches(answer: string, pattern: string): string | null {
    try {
      return new RegExp(pattern, 'u').test(answer) ? null : t('the pattern does not fit');
    } catch {
      return t('the pattern is not valid');
    }
  }

  private oneLabel(answer: string, wanted: string[]): string | null {
    const labels = (this.rule.labels ?? []).map(AnswerRule.words);
    if (!labels.some((label) => AnswerRule.same(label, wanted))) return t('not one of the words');
    let found = AnswerRule.labelsIn(answer, labels);
    if (found.length > 1 && answer.includes(':')) found = AnswerRule.labelsIn(answer.slice(answer.lastIndexOf(':') + 1), labels);
    if (found.length === 0) return t('none of the words');
    if (found.length > 1) return found.length === 2 ? t('two words') : t('{0} words', found.length);
    return AnswerRule.same(found[0], wanted) ? null : t('another word');
  }

  /** "no refund" is not also "refund". */
  private static labelsIn(answer: string, labels: string[][]): string[][] {
    const rest = AnswerRule.words(answer);
    return [...labels]
      .sort((a, b) => b.length - a.length)
      .filter((label) => {
        let start = AnswerRule.find(rest, label);
        const there = start >= 0;
        while (start >= 0) {
          rest.splice(start, label.length, '');
          start = AnswerRule.find(rest, label);
        }
        return there;
      });
  }

  private static contains(text: string[], wanted: string[]): boolean {
    const start = AnswerRule.find(text, wanted, true);
    if (start < 0) return false;
    if (wanted.some((word) => NOT_BEFORE.has(word) || NOT_AFTER.has(word))) return true;
    return !NOT_BEFORE.has(text[start - 1]) && !NOT_AFTER.has(text[start + wanted.length]);
  }

  private static find(text: string[], part: string[], endings = false): number {
    if (part.length === 0) return -1;
    const same = (word: string, wanted: string, last: boolean) => word === wanted || (last && endings && wanted.length > 2 && /^\p{L}+$/u.test(wanted) && word.startsWith(wanted));
    for (let start = 0; start + part.length <= text.length; start += 1) if (part.every((wanted, index) => same(text[start + index], wanted, index === part.length - 1))) return start;
    return -1;
  }

  private static same(a: string[], b: string[]): boolean {
    return a.length === b.length && a.every((word, index) => word === b[index]);
  }

  private static words(text: string): string[] {
    const folded = text.normalize('NFKC').replaceAll(/[İIı]/g, 'i').toLowerCase();
    return (folded.match(TOKEN) ?? []).filter((token) => !PUNCTUATION.has(token)).map((token) => (/^-?\d/.test(token) ? AnswerRule.number(token) : token));
  }

  private static number(token: string): string {
    if (/[:/]/.test(token)) return token;
    if (GROUPED.test(token)) return token.replaceAll(/[.,]/g, '');
    const signs = token.match(/[.,]/g) ?? [];
    const last = signs.at(-1);
    if (signs.length > 1 && signs.slice(0, -1).includes(last!)) return token;
    if (!last) return token === '-0' ? '0' : token;
    const at = token.lastIndexOf(last);
    const rest = token.slice(at + 1).replace(/0+$/, '');
    const whole = token.slice(0, at).replaceAll(/[.,]/g, '');
    const value = rest ? `${whole}.${rest}` : whole;
    return value === '-0' ? '0' : value;
  }

  private static json(answer: string): Record<string, unknown> | null {
    const [start, end] = [answer.indexOf('{'), answer.lastIndexOf('}')];
    if (start < 0 || end <= start) return null;
    try {
      return JSON.parse(answer.slice(start, end + 1)) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
}
