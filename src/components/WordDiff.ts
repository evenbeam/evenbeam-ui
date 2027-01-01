export interface DiffPart {
  text: string;
  changed: boolean;
}

/** The words of a text that another text does not have at the same place. */
export class WordDiff {
  // Above this the table of the comparison is too large for a page.
  private static readonly CELLS = 1_000_000;

  static parts(text: string, other: string): DiffPart[] {
    const mine = WordDiff.words(text);
    const theirs = WordDiff.words(other);
    if (text === other || mine.length * theirs.length > WordDiff.CELLS) return [{ text, changed: false }];
    const kept = WordDiff.kept(mine, theirs);
    const parts: DiffPart[] = [];
    mine.forEach((word, index) => {
      const changed = !kept.has(index);
      const last = parts[parts.length - 1];
      if (last && last.changed === changed) last.text += word;
      else parts.push({ text: word, changed });
    });
    return parts;
  }

  /** How many lines of a text the other one does not have. */
  static changedLines(text: string, other: string): number {
    const count = (mine: string, theirs: string) => {
      const known = new Set(theirs.split('\n'));
      return mine.split('\n').filter((line) => !known.has(line)).length;
    };
    return Math.max(count(text, other), count(other, text));
  }

  private static words(text: string): string[] {
    return text.match(/\s+|[^\s]+/g) ?? [];
  }

  /** The positions of the longest common list of words. */
  private static kept(a: string[], b: string[]): Set<number> {
    const width = b.length + 1;
    const length = new Uint32Array((a.length + 1) * width);
    for (let i = a.length - 1; i >= 0; i -= 1) {
      for (let j = b.length - 1; j >= 0; j -= 1) {
        length[i * width + j] = a[i] === b[j] ? length[(i + 1) * width + j + 1] + 1 : Math.max(length[(i + 1) * width + j], length[i * width + j + 1]);
      }
    }
    const kept = new Set<number>();
    for (let i = 0, j = 0; i < a.length && j < b.length; ) {
      if (a[i] === b[j]) {
        kept.add(i);
        i += 1;
        j += 1;
      } else if (length[(i + 1) * width + j] >= length[i * width + j + 1]) i += 1;
      else j += 1;
    }
    return kept;
  }
}
