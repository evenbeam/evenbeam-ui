import { describe, expect, it } from 'vitest';
import { AnswerRule, type RuleConfig } from './AnswerRule';

const LABELS = ['refund', 'no refund', 'other'];

describe('the rule of the accuracy node', () => {
  it.each<[RuleConfig, string, string, string | null]>([
    [{ name: 'contains' }, 'It costs 25 euros.', '25', null],
    [{ name: 'contains' }, 'It costs 250 euros.', '25', 'the words are not there'],
    [{ name: 'contains' }, 'It is not allowed.', 'allowed', 'the words are not there'],
    [{ name: 'contains' }, 'İADE edilir', 'iade', null],
    [{ name: 'contains' }, 'The price is 1,200.50', '1200.5', null],
    [{ name: 'contains' }, 'Yes', ' ', 'no right answer given'],
    [{ name: 'exact' }, 'Yes.', 'yes', null],
    [{ name: 'exact' }, 'Yes, you can.', 'yes', 'another text'],
    [{ name: 'regex', pattern: '^ORD-\\d+$' }, 'ORD-15', '', null],
    [{ name: 'regex', pattern: '[' }, 'a', '', 'the pattern is not valid'],
    [{ name: 'label_set', labels: LABELS }, 'This is no refund.', 'no refund', null],
    [{ name: 'label_set', labels: LABELS }, 'This is no refund.', 'refund', 'another word'],
    [{ name: 'label_set', labels: LABELS }, 'refund or other', 'refund', 'two words'],
    [{ name: 'label_set', labels: LABELS }, 'Not refund or other. Answer: other', 'other', null],
    [{ name: 'json_field', field: 'topic' }, '{"topic": "Refund"}', 'refund', null],
    [{ name: 'json_field', field: 'topic' }, '{"kind": "refund"}', 'refund', 'the field is not there'],
    [{ name: 'json_field', field: 'topic' }, 'refund', 'refund', 'no JSON'],
  ])('%j reads "%s" for "%s"', (rule, answer, expected, why) => {
    expect(new AnswerRule(rule).why(answer, expected)).toBe(why);
  });
});
