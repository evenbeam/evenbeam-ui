import { useMentions } from '../api/queries';
import type { TalkGroup } from './Talks';

/** Does a talk name the reader, who has not answered or seen it yet? */
export function useNamesMe(): (talk: TalkGroup) => boolean {
  const ids = new Set(useMentions().data?.map((note) => note.id));
  return (talk) => [talk.first, ...talk.answers].some((note) => ids.has(note.id));
}
