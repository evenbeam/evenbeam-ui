import { t } from '../i18n';
import { Rows, type Row } from './Rows';

interface Line {
  /** Null: the user added the row. */
  before: Row | null;
  texts: Record<string, string>;
  removed: boolean;
}

/** The rows of a dataset while the user writes in them. A change gives a new draft. */
export class RowsDraft {
  private constructor(
    readonly fields: string[],
    readonly lines: Line[],
  ) {}

  static of(rows: Row[]): RowsDraft {
    const fields = Rows.fields(rows);
    return new RowsDraft(
      fields,
      rows.map((row) => ({ before: row, texts: Object.fromEntries(fields.map((field) => [field, Rows.text(row[field])])), removed: false })),
    );
  }

  write(index: number, field: string, text: string): RowsDraft {
    return this.change(index, (line) => ({ ...line, texts: { ...line.texts, [field]: text } }));
  }

  /** Removes a row, or keeps it again. */
  toggle(index: number): RowsDraft {
    return this.change(index, (line) => ({ ...line, removed: !line.removed }));
  }

  /** The row as it was before. A new row goes away. */
  restore(index: number): RowsDraft {
    const { before } = this.lines[index];
    if (!before) return new RowsDraft(this.fields, this.lines.filter((_, at) => at !== index));
    return this.change(index, (line) => ({ ...line, texts: Object.fromEntries(this.fields.map((field) => [field, Rows.text(before[field])])), removed: false }));
  }

  /** New, removed, or with another text. */
  touched(index: number): boolean {
    const line = this.lines[index];
    return !line.before || line.removed || this.fields.some((field) => this.changedAt(index, field));
  }

  /** How many rows have each value of a field. */
  countOf(field: string, value: string): number {
    return this.lines.filter((line) => !line.removed && line.texts[field] === value).length;
  }

  add(): RowsDraft {
    return new RowsDraft(this.fields, [...this.lines, { before: null, texts: Object.fromEntries(this.fields.map((field) => [field, ''])), removed: false }]);
  }

  private change(index: number, edit: (line: Line) => Line): RowsDraft {
    return new RowsDraft(
      this.fields,
      this.lines.map((line, at) => (at === index ? edit(line) : line)),
    );
  }

  changedAt(index: number, field: string): boolean {
    const { before, texts } = this.lines[index];
    return texts[field] !== Rows.text(before?.[field]);
  }

  changes(): { changed: number; added: number; removed: number } {
    const old = this.lines.flatMap((line, index) => (line.before ? [index] : []));
    return {
      changed: old.filter((index) => !this.lines[index].removed && this.fields.some((field) => this.changedAt(index, field))).length,
      added: this.lines.filter((line) => !line.before && !line.removed).length,
      removed: old.filter((index) => this.lines[index].removed).length,
    };
  }

  matching(search: string): number[] {
    return Rows.matching(
      this.lines.map((line) => line.texts),
      search,
    );
  }

  /** Why the rows cannot be saved; null: they can. */
  problem(): string | null {
    if (this.lines.every((line) => line.removed)) return t('A dataset needs one row or more.');
    for (const [index, line] of this.lines.entries()) {
      if (line.removed) continue;
      if (!line.before && Object.values(line.texts).every((text) => !text.trim())) return t('Row {0} is empty. Fill it or remove it.', index + 1);
      try {
        this.row(line);
      } catch (error) {
        return `${t('Row {0}', index + 1)}: ${(error as Error).message}`;
      }
    }
    return null;
  }

  rows(): Row[] {
    return this.lines.filter((line) => !line.removed).map((line) => this.row(line));
  }

  /** A new row takes the kind of its values from the first row. */
  private row(line: Line): Row {
    const like = line.before ?? this.lines.find((item) => item.before)?.before ?? {};
    const values = this.fields.flatMap((field) => {
      // A field that the row did not have stays out while it is empty.
      if (!line.texts[field] && !(line.before ? field in line.before : field in like)) return [];
      if (line.before && line.texts[field] === Rows.text(line.before[field])) return [[field, line.before[field]]];
      return [[field, Rows.value(line.texts[field], like[field])]];
    });
    return Object.fromEntries(values) as Row;
  }
}
