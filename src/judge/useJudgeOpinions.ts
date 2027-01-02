import { useEffect, useRef, useState } from 'react';
import { useAskJudge } from '../api/suites';
import type { JudgeOpinion } from '../api/types';

/** The verdicts of the judge. It reads the answers one after the other, in the background. */
export function useJudgeOpinions(project: string, agent: string) {
  const { mutateAsync } = useAskJudge(project, agent);
  const [opinions, setOpinions] = useState<Record<string, JudgeOpinion>>({});
  const [error, setError] = useState<Error | null>(null);
  const [reads, setReads] = useState(false);
  // Another judge or question starts a new round: what the old one still says is dropped.
  const round = useRef(0);
  useEffect(
    () => () => {
      round.current += 1;
    },
    [],
  );

  const read = async (model: string, question: string, items: string[]) => {
    round.current += 1;
    const mine = round.current;
    setError(null);
    setReads(true);
    for (const item_id of items.filter((item) => !opinions[item])) {
      try {
        const opinion = await mutateAsync({ model, question, item_id });
        if (mine !== round.current) return;
        setOpinions((before) => ({ ...before, [item_id]: opinion }));
      } catch (problem) {
        if (mine !== round.current) return;
        // The next answer fails the same way, for example without quota.
        setError(problem as Error);
        break;
      }
    }
    setReads(false);
  };

  const forget = () => {
    round.current += 1;
    setOpinions({});
    setError(null);
    setReads(false);
  };

  return { opinions, error, reads, read, forget };
}
