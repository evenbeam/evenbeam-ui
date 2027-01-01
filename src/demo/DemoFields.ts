import type { DatasetFields, FieldRule, FileCheck } from '../api/types';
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

  /** What a new file holds, and its rows that do not fit. */
  static read(rows: Record<string, unknown>[], sent?: FieldRule[]): Pick<FileCheck, 'report' | 'wrong_rows'> {
    const rules = sent ?? DemoFields.found(rows, true);
    const misfits = rules.flatMap((rule) =>
      rows.flatMap((row, index) => {
        const problem = DemoFields.problem(rule, String(row[rule.name] ?? ''));
        return problem ? [{ row: index + 1, field: rule.name, problem }] : [];
      }),
    );
    const report: DatasetFields = { saved: false, rows: rows.length, misfits: misfits.slice(0, 50), fields: rules.map((rule) => ({ rule, fits: rows.length - misfits.filter((misfit) => misfit.field === rule.name).length, values: [] })) };
    return { report, wrong_rows: [...new Set(report.misfits.map((misfit) => misfit.row))].sort((a, b) => a - b).map((row) => ({ row, fields: rows[row - 1] })) };
  }

  private static problem(rule: FieldRule, text: string): string | null {
    if (!text.trim()) return rule.required ? 'the value is empty' : null;
    if (rule.kind === 'choice' && !rule.values?.includes(text)) return `not one of ${rule.values?.join(', ')}`;
    if (rule.kind === 'number' && !Number.isFinite(Number(text))) return 'not a number';
    return rule.kind === 'boolean' && !/^(true|false)$/i.test(text) ? 'not true or false' : null;
  }

  private static found(rows: Record<string, unknown>[], file = false): FieldRule[] {
    return Object.keys(rows[0] ?? {}).map((name): FieldRule => {
      const all = rows.map((row) => String(row[name] ?? ''));
      // In a file a value of one row is more likely a mistake.
      const values = [...new Set(all.filter((value) => value && (!file || all.indexOf(value) !== all.lastIndexOf(value))))].sort();
      if (name === 'id') return { ...PLAIN, values: [], name, kind: 'text', use: 'row_name', unique: true };
      if (values.length > 1 && values.length <= 5) return { ...PLAIN, name, kind: 'choice', use: 'answer', values };
      return { ...PLAIN, values: [], name, kind: 'text', use: name === 'question' ? 'question' : 'none' };
    });
  }
}
