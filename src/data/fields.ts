import { Braces, Calendar, Check, Hash, List, MessageSquareText, type LucideIcon } from 'lucide-react';
import type { FieldRule } from '../api/types';
import { t } from '../i18n';

export type FieldKind = FieldRule['kind'];
export type FieldUse = FieldRule['use'];

export const KINDS: FieldKind[] = ['text', 'choice', 'number', 'boolean', 'date', 'json'];
export const USES: FieldUse[] = ['question', 'answer', 'row_name', 'none'];
/** A violet, amber… icon for each kind, the same on every page. */
export const KIND_LOOK: Record<FieldKind, { icon: LucideIcon; colour: string }> = {
  text: { icon: MessageSquareText, colour: 'text-violet-400' },
  choice: { icon: List, colour: 'text-amber-500' },
  number: { icon: Hash, colour: 'text-sky-400' },
  boolean: { icon: Check, colour: 'text-emerald-400' },
  date: { icon: Calendar, colour: 'text-pink-400' },
  json: { icon: Braces, colour: 'text-cyan-400' },
};

/** The words of a rule. */
export class FieldWords {
  static kind(kind: FieldKind): string {
    return { text: t('Text'), choice: t('One of a list'), number: t('Number'), boolean: t('Yes or no'), date: t('Date'), json: 'JSON' }[kind];
  }

  static about(kind: FieldKind): string {
    return {
      text: t('any words'),
      choice: t('only these values'),
      number: t('with a lowest and highest'),
      boolean: t('true or false'),
      date: t('a day, or a day and time'),
      json: t('an object or a list'),
    }[kind];
  }

  static use(use: FieldUse): string {
    return { question: t('what the model reads'), answer: t('the right answer'), row_name: t('name of the row'), none: t('not used') }[use];
  }

  static rule(rule: FieldRule): string {
    const range = [rule.minimum != null && t('from {0}', rule.minimum), rule.maximum != null && t('to {0}', rule.maximum)].filter(Boolean).join(' ');
    const parts = [
      rule.kind === 'choice' && rule.values?.join(', '),
      rule.kind === 'number' && range,
      rule.required && t('not empty'),
      rule.unique && t('each value one time'),
      rule.kind === 'text' && rule.max_length != null && t('at most {0} characters', rule.max_length.toLocaleString()),
    ];
    return parts.filter(Boolean).join(', ') || t('every value fits');
  }
}
