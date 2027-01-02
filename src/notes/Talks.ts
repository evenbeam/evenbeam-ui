import type { NoteRecord, ProjectMember } from '../api/types';

/** A first comment with its answers, oldest first. */
export interface TalkGroup {
  first: NoteRecord;
  answers: NoteRecord[];
}

export class Talks {
  /** An answer whose first comment was deleted stands alone. */
  static of(notes: NoteRecord[]): TalkGroup[] {
    const ids = new Set(notes.map((note) => note.id));
    const isFirst = (note: NoteRecord) => note.answers === null || !ids.has(note.answers);
    return notes.filter(isFirst).map((first) => ({ first, answers: notes.filter((note) => !isFirst(note) && note.answers === first.id) }));
  }

  static isOpen(talk: TalkGroup): boolean {
    return [talk.first, ...talk.answers].some((note) => note.needs_answer && !note.solved_at);
  }

  /** The name that a person types at the end of ``text``: "@le" gives "le". */
  static typed(text: string): string | null {
    return /(?:^|[^\w.@-])@([\w.-]*)$/.exec(text)?.[1] ?? null;
  }

  static people(members: ProjectMember[], typed: string, me: string | undefined): ProjectMember[] {
    const wanted = typed.toLowerCase();
    return members.filter((member) => member.username !== me && `${member.username} ${member.display_name}`.toLowerCase().includes(wanted)).slice(0, 5);
  }

  /** The text in parts; the names of ``mentions`` are parts of their own. */
  static parts(body: string, mentions: string[]): { text: string; person: boolean }[] {
    const names = new Set(mentions.map((name) => `@${name}`));
    return body
      .split(/(@[\w][\w.-]*)/)
      .filter(Boolean)
      .flatMap((text) => {
        const name = text.replace(/[.-]+$/, '');
        if (!names.has(name)) return [{ text, person: false }];
        return [{ text: name, person: true }, ...(name === text ? [] : [{ text: text.slice(name.length), person: false }])];
      });
  }
}
