export interface DiffLine {
  text: string;
  kind: 'same' | 'new' | 'gone';
}

/** Two texts as lines: what stays, what is new and what is gone. */
export class LineDiff {
  static of(before: string, after: string): DiffLine[] {
    const a = before.split('\n');
    const b = after.split('\n');
    const width = b.length + 1;
    const length = new Uint32Array((a.length + 1) * width);
    for (let i = a.length - 1; i >= 0; i -= 1)
      for (let j = b.length - 1; j >= 0; j -= 1) length[i * width + j] = a[i] === b[j] ? length[(i + 1) * width + j + 1] + 1 : Math.max(length[(i + 1) * width + j], length[i * width + j + 1]);
    const lines: DiffLine[] = [];
    let i = 0;
    let j = 0;
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && a[i] === b[j]) {
        lines.push({ text: a[i], kind: 'same' });
        i += 1;
        j += 1;
      } else if (j >= b.length || (i < a.length && length[(i + 1) * width + j] >= length[i * width + j + 1])) {
        lines.push({ text: a[i], kind: 'gone' });
        i += 1;
      } else {
        lines.push({ text: b[j], kind: 'new' });
        j += 1;
      }
    }
    return lines;
  }
}
