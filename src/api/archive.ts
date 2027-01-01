import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type { ArchivedThing } from './types';

const ARCHIVE = ['archive'] as const;

/** Everything that is archived in the projects of the user. */
export function useArchived(enabled: boolean) {
  return useQuery({
    queryKey: ARCHIVE,
    enabled,
    queryFn: async (): Promise<ArchivedThing[]> => (await api.GET('/api/v1/archive', {})).data ?? [],
  });
}

export type ThingRef = Pick<ArchivedThing, 'kind' | 'key'> & { project?: string | null };

/** One archived thing goes away for good, before its day. */
export function useDeleteForGood() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (thing: ThingRef) => {
      await api.POST('/api/v1/archive/delete', { body: thing });
    },
    onSuccess: () => void queryClient.invalidateQueries(),
  });
}

/** Puts one thing away or brings it back. It can change any list, so all lists load again. */
export function useArchive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ archived, reason = '', ...thing }: ThingRef & { archived: boolean; reason?: string }): Promise<ArchivedThing> => (await api.PUT('/api/v1/archive', { body: { ...thing, archived, reason } })).data!,
    onSuccess: () => void queryClient.invalidateQueries(),
  });
}
