import type { RowRepair } from '../api/queries';
import type { FieldRule, FileCheck } from '../api/types';

/** What the user changes in the rows of a file before it is saved. Each change gives a new object. */
export class FileRepairs {
  constructor(private readonly rows: ReadonlyMap<number, Record<string, string> | null> = new Map()) {}

  write(row: number, field: string, text: string): FileRepairs {
    return new FileRepairs(new Map(this.rows).set(row, { ...this.rows.get(row), [field]: text }));
  }

  leaveOut(numbers: number[]): FileRepairs {
    const rows = new Map(this.rows);
    numbers.forEach((row) => rows.set(row, null));
    return new FileRepairs(rows);
  }

  isOut(row: number): boolean {
    return this.rows.get(row) === null;
  }

  textOf(row: number, field: string): string | undefined {
    return this.rows.get(row)?.[field];
  }

  get leftOut(): number {
    return [...this.rows.values()].filter((fields) => fields === null).length;
  }

  /** A quick look for the colour of the box. The server checks every rule again. */
  solves(row: number, field: string, rules: FieldRule[]): boolean {
    const text = this.textOf(row, field);
    const rule = rules.find((item) => item.name === field);
    if (text === undefined || !rule) return false;
    if (!text.trim()) return !rule.required;
    if (rule.kind === 'choice') return (rule.values ?? []).some((value) => (rule.case_sensitive ? value === text : value.toLowerCase() === text.toLowerCase()));
    if (rule.kind === 'number') return Number.isFinite(Number(text));
    if (rule.kind === 'boolean') return /^(true|false)$/i.test(text.trim());
    return true;
  }

  /** Every wrong value has a good one now, or its row is left out. */
  complete(read: FileCheck, rules: FieldRule[]): boolean {
    return (read.report?.misfits ?? []).every((misfit) => this.isOut(misfit.row) || this.solves(misfit.row, misfit.field, rules));
  }

  /** For the server: a value of the same kind as in the other rows. */
  toSend(rules: FieldRule[]): RowRepair[] {
    return [...this.rows].map(([row, fields]) => ({ row, fields: fields && Object.fromEntries(Object.entries(fields).map(([name, text]) => [name, rules.find((rule) => rule.name === name)?.kind === 'json' ? FileRepairs.json(text) : text])) }));
  }

  private static json(text: string): unknown {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }

  /** The values of a column for a list: those that the server found, else those of the first rows. */
  static valuesOf(read: FileCheck, name: string): string[] {
    const found = read.report?.fields.find((field) => field.rule.name === name);
    if (found?.rule.values?.length) return found.rule.values;
    const values = [...new Set((read.sample ?? []).map((row) => String(row[name] ?? '')).filter(Boolean))];
    return values.slice(0, 20).sort();
  }
}
