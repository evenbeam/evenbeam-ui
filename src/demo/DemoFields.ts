import type { DatasetFields, FieldRule } from '../api/types';
import { DemoData } from './data';

const PLAIN = { use: 'none', required: true, unique: false, max_length: null, values: [], case_sensitive: true, minimum: null, maximum: null } as const;

/** The field rules of the demo datasets. The demo takes every row as one that fits. */
export class DemoFields {
  private static readonly saved = new Map<number, FieldRule[]>();

  static of(id: number, rules = DemoFields.saved.get(id)): DatasetFields {
    const rows = DemoData.rows(id);
    const shown = rules ?? DemoFields.found(rows);
    return {
      saved: DemoFields.saved.has(id),
      rows: rows.length,
      misfits: [],
      fields: shown.map((rule) => ({ rule, fits: rows.length, values: rule.kind === 'choice' ? (rule.values ?? []).map((value) => ({ value, rows: rows.filter((row) => String(row[rule.name]) === value).length })) : [] })),
    };
  }

  static save(id: number, rules: FieldRule[]): DatasetFields {
    DemoFields.saved.set(id, rules);
    return DemoFields.of(id);
  }

  private static found(rows: Record<string, unknown>[]): FieldRule[] {
    return Object.keys(rows[0] ?? {}).map((name): FieldRule => {
      const values = [...new Set(rows.map((row) => String(row[name])))].sort();
      if (name === 'id') return { ...PLAIN, values: [], name, kind: 'text', use: 'row_name', unique: true };
      if (values.length > 1 && values.length <= 5) return { ...PLAIN, name, kind: 'choice', use: 'answer', values };
      return { ...PLAIN, values: [], name, kind: 'text', use: name === 'question' ? 'question' : 'none' };
    });
  }
}
