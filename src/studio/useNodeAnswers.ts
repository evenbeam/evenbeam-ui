import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { keys } from '../api/queries';
import type { NodeAnswer } from '../api/types';

/** Answers that were written at the same moment can come out of order, so each read starts a bit earlier. */
const OVERLAP = 50;

/** What a node has answered so far. While it works, the new answers come every two seconds. */
export function useNodeAnswers(run: string | null, node: string, { working, enabled }: { working: boolean; enabled: boolean }) {
  const client = useQueryClient();
  const queryKey = [...keys.run(run ?? ''), 'answers', node];
  return useQuery({
    queryKey,
    enabled: enabled && run !== null,
    refetchInterval: working ? 2_000 : false,
    queryFn: async (): Promise<NodeAnswer[]> => {
      const known = client.getQueryData<NodeAnswer[]>(queryKey) ?? [];
      const after = known.at(-OVERLAP)?.id ?? 0;
      const fresh = (await api.GET('/api/v1/runs/{run_id}/nodes/{node_id}/answers', { params: { path: { run_id: run ?? '', node_id: node }, query: { after, limit: 1000 } } })).data ?? [];
      const all = new Map([...known, ...fresh].map((answer) => [answer.id, answer]));
      return [...all.values()].sort((a, b) => a.id - b.id);
    },
  });
}
