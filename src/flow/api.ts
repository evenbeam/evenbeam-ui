import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { keys } from '../api/queries';
import type { ApiKeyCreated, FlowAnswer, LiveUse, VersionSpec } from '../api/types';
import type { FlowDraft } from './FlowDraft';

/** One question through a flow, saved or not. */
export function useTryFlow(project: string) {
  return useMutation({
    mutationFn: async ({ flow, fields }: { flow: FlowDraft; fields: Record<string, string> }): Promise<FlowAnswer> =>
      (await api.POST('/api/v1/projects/{slug}/try-flow', { params: { path: { slug: project } }, body: { flow: { steps: flow.steps }, fields } })).data!,
  });
}

export function useLiveUse(project: string, agent: string) {
  return useQuery({
    queryKey: ['live-use', project, agent],
    queryFn: async (): Promise<LiveUse> => (await api.GET('/api/v1/live/{project}/{agent}/use', { params: { path: { project, agent } } })).data!,
    refetchInterval: 30_000,
  });
}

export interface NewFlowVersion {
  project: string;
  agent: string;
  flow: FlowDraft;
  before?: VersionSpec;
  label: string;
  known: number;
}

/** The flow as the next version of an agent. */
export function useSaveFlowVersion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ project, agent, flow, before, label, known }: NewFlowVersion) =>
      (
        await api.POST('/api/v1/agents/{agent}/versions', {
          params: { path: { agent }, query: { project } },
          // Without a number the server gives the prompt its next one.
          body: { ...(flow.toSpec(before) as VersionSpec), label, known_version: known },
        })
      ).data!,
    onSuccess: (_, { project, agent }) => {
      for (const queryKey of [keys.versions(project, agent), keys.agents, keys.fleet]) void queryClient.invalidateQueries({ queryKey });
    },
  });
}

/** A key for one app: it asks the agents of the project and reads, nothing more. */
export function useCreateAppKey(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (name: string): Promise<ApiKeyCreated> => (await api.POST('/api/v1/me/api-keys', { body: { name, expires_in_days: 90, project, role: 'viewer' } })).data!,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: keys.apiKeys }),
  });
}
