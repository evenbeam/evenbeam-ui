import { RecordPath } from './recordPath';

type Fields = Record<string, unknown>;

/** The fields of a record as texts to edit. */
export class RecordTexts {
  static of(fields: Fields): Record<string, string> {
    return Object.fromEntries(Object.entries(fields).map(([field, value]) => [field, RecordPath.text(value)]));
  }

  /** The fields with the new texts; null: nothing changed. What the user did not touch keeps its kind, for example a number. */
  static changed(fields: Fields, texts: Record<string, string>): Fields | null {
    const before = RecordTexts.of(fields);
    const changed = Object.keys(texts).filter((field) => texts[field] !== before[field]);
    return changed.length ? { ...fields, ...Object.fromEntries(changed.map((field) => [field, texts[field]])) } : null;
  }

  static rows(text: string): number {
    return Math.min(8, Math.max(2, Math.ceil(text.length / 90)));
  }
}
