import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import type { components } from '../api/schema';
import type { Estimate, EstimateRequest, ModelTokenReport, OwnModelTokens, PersonLimits } from '../api/types';

type Schemas = components['schemas'];

/** About how many tokens a piece of work uses. Null: nothing to ask yet. */
export function useEstimate(project: string, work: EstimateRequest | null) {
  return useQuery({
    queryKey: ['estimate', project, work],
    enabled: work !== null && project !== '',
    retry: false,
    gcTime: 0,
    queryFn: async (): Promise<Estimate> => (await api.POST('/api/v1/estimates', { params: { query: { project } }, body: work as Schemas['EstimateRequest'] })).data!,
  });
}

const PEOPLE = ['person-tokens'] as const;

export function usePersonLimits() {
  return useQuery({ queryKey: PEOPLE, queryFn: async (): Promise<PersonLimits> => (await api.GET('/api/v1/admin/person-tokens')).data! });
}

/** Without a username: the number for everybody. */
export function useSetPersonLimit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ username, tokens }: { username?: string; tokens: number | null }): Promise<PersonLimits> => {
      const body = { tokens_per_day: tokens };
      if (username === undefined) return (await api.PUT('/api/v1/admin/person-tokens', { body })).data!;
      return (await api.PUT('/api/v1/admin/person-tokens/{username}', { params: { path: { username } }, body })).data!;
    },
    onSuccess: (limits) => {
      queryClient.setQueryData(PEOPLE, limits);
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });
}

/** What the user may still use of each model today. */
export function useOwnModelTokens(project: string, enabled = true) {
  return useQuery({
    queryKey: ['projects', project, 'model-tokens'],
    enabled: enabled && project !== '',
    queryFn: async (): Promise<OwnModelTokens[]> => (await api.GET('/api/v1/projects/{slug}/model-tokens', { params: { path: { slug: project } } })).data ?? [],
  });
}

const BY_MODEL = ['model-tokens'] as const;

export function useModelTokens() {
  return useQuery({ queryKey: BY_MODEL, queryFn: async (): Promise<ModelTokenReport> => (await api.GET('/api/v1/admin/model-tokens')).data!, refetchInterval: 15_000 });
}

export function useSetModelLimit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Schemas['ModelLimitChange']): Promise<ModelTokenReport> => (await api.PUT('/api/v1/admin/model-tokens', { body })).data!,
    onSuccess: (report) => queryClient.setQueryData(BY_MODEL, report),
  });
}
