export interface DiffLine {
  op: ' ' | '-' | '+';
  text: string;
}

/** The lines that changed between two texts, by their longest common part. */
export class LineDiff {
  static of(base: string, head: string): DiffLine[] {
    const a = base.split('\n');
    const b = head.split('\n');
    const common = LineDiff.lengths(a, b);
    const lines: DiffLine[] = [];
    let i = 0;
    let j = 0;
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && a[i] === b[j]) {
        lines.push({ op: ' ', text: a[i] });
        i += 1;
        j += 1;
      } else if (i < a.length && (j === b.length || common[i + 1][j] >= common[i][j + 1])) {
        lines.push({ op: '-', text: a[i] });
        i += 1;
      } else {
        lines.push({ op: '+', text: b[j] });
        j += 1;
      }
    }
    return lines;
  }

  /** [i][j]: the longest common part of the lines from i and from j on. */
  private static lengths(a: string[], b: string[]): number[][] {
    const table = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
    for (let i = a.length - 1; i >= 0; i -= 1)
      for (let j = b.length - 1; j >= 0; j -= 1) table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    return table;
  }
}
