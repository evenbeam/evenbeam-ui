import { t } from '../i18n';

export type Row = Record<string, unknown>;

/** The rows of a dataset as text in a table, and back. */
export class Rows {
  /** The fields in the order of the file. A field can be in some rows only. */
  static fields(rows: Row[]): string[] {
    return [...new Set(rows.flatMap((row) => Object.keys(row)))];
  }

  static text(value: unknown): string {
    if (value === undefined || value === null) return '';
    return typeof value === 'string' ? value : JSON.stringify(value);
  }

  /** The typed text as a value of the same kind as before: a number stays a number. Throws when it does not fit. */
  static value(text: string, before: unknown): unknown {
    if (before === undefined || before === null || typeof before === 'string') return text === '' && typeof before !== 'string' ? (before ?? null) : text;
    try {
      return JSON.parse(text);
    } catch {
      throw new Error(t('“{0}” is not a value like the one before. Write for example {1}.', text, JSON.stringify(before)));
    }
  }

  static matching(rows: Row[], search: string): number[] {
    const words = search.trim().toLocaleLowerCase();
    return rows.flatMap((row, index) => (!words || Object.values(row).some((value) => Rows.text(value).toLocaleLowerCase().includes(words)) ? [index] : []));
  }
}
