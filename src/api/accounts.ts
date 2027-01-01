import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import { ME_KEY } from '../auth/session';
import { keys } from './queries';
import type { KeepingChange, KeepingSettings, Me, OpenSession, PasswordLinkRecord, RecoveryCodes, SecurityAlert, Team, TwoStepStart } from './types';

/** Platform admin: close or open an account. A closed one cannot sign in. */
export function useSetUserActive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ username, active }: { username: string; active: boolean }) =>
      (await api.PATCH('/api/v1/users/{username}', { params: { path: { username } }, body: { is_active: active } })).data,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: keys.users }),
  });
}

/** Platform admin: a link with which the user sets the own password. */
export function useMakePasswordLink() {
  return useMutation({
    mutationFn: async (username: string) => (await api.POST('/api/v1/users/{username}/password-link', { params: { path: { username } } })).data!,
  });
}

/** Platform admin: end every session of a user. The password stays. */
export function useSignUserOut() {
  return useMutation({
    mutationFn: async (username: string) => {
      await api.POST('/api/v1/users/{username}/sign-out', { params: { path: { username } } });
    },
  });
}

const LINKS_KEY = ['me', 'password-links'];

/** The password links that an admin made for the signed-in user. */
export function useMyPasswordLinks() {
  return useQuery({
    queryKey: LINKS_KEY,
    queryFn: async (): Promise<PasswordLinkRecord[]> => (await api.GET('/api/v1/me/password-links')).data ?? [],
    refetchInterval: 5 * 60_000,
  });
}

/** `cancel`: the open link stops. `seen`: the user read the notice of a change. */
export function useAnswerPasswordLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (answer: 'cancel' | 'seen') => {
      if (answer === 'cancel') await api.POST('/api/v1/me/password-links/cancel');
      else await api.POST('/api/v1/me/password-links/seen');
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: LINKS_KEY }),
  });
}

export function useChangeMyName() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (name: string): Promise<Me> => (await api.PATCH('/api/v1/me', { body: { display_name: name } })).data!,
    onSuccess: (me) => {
      queryClient.setQueryData(ME_KEY, me);
      void queryClient.invalidateQueries({ queryKey: keys.users });
    },
  });
}

export function useChangeMyPassword() {
  return useMutation({
    mutationFn: async (body: { current: string; password: string }) => {
      await api.PUT('/api/v1/me/password', { body });
    },
  });
}

/** Team lead: does a roll back need a gate first? */
export function useSetRollbackGate(team: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (needsGate: boolean): Promise<Team> =>
      (await api.PATCH('/api/v1/teams/{team}', { params: { path: { team } }, body: { rollback_needs_gate: needsGate } })).data!,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: keys.teams });
      void queryClient.invalidateQueries({ queryKey: keys.agents });
    },
  });
}

/** The password again: sensitive actions then work for 15 minutes. */
export function useConfirmPassword() {
  return useMutation({
    mutationFn: async (password: string) => {
      await api.POST('/api/v1/me/confirm', { body: { password } });
    },
  });
}

/** The secret for the authenticator app. It works after the first code. */
export function useStartTwoStep() {
  return useMutation({ mutationFn: async (): Promise<TwoStepStart> => (await api.POST('/api/v1/me/two-step/start')).data! });
}

/** The first code turns it on. The answer has the spare codes, one time. */
export function useTurnTwoStepOn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (code: string): Promise<RecoveryCodes> => (await api.POST('/api/v1/me/two-step/on', { body: { code } })).data!,
    // Not at once: the card would close the window that has the spare codes.
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: keys.users }),
  });
}

export function useTurnTwoStepOff() {
  return useMutation({
    mutationFn: async (code: string) => {
      await api.POST('/api/v1/me/two-step/off', { body: { code } });
    },
  });
}

/** Platform admin: for a user who has no phone and no spare code. */
export function useRemoveTwoStep() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (username: string) => {
      await api.POST('/api/v1/users/{username}/two-step-off', { params: { path: { username } } });
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: keys.users }),
  });
}

/** Platform admin: the personal data of a closed account goes away for good. */
export function useErasePerson() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (username: string) => {
      await api.POST('/api/v1/users/{username}/erase', { params: { path: { username } } });
    },
    onSuccess: () => void queryClient.invalidateQueries(),
  });
}

const KEEPING = ['admin', 'keeping'] as const;

/** How many days the platform keeps old data. */
export function useKeeping(enabled = true) {
  return useQuery({ queryKey: KEEPING, enabled, queryFn: async (): Promise<KeepingSettings> => (await api.GET('/api/v1/admin/keeping')).data! });
}

export function useSaveKeeping() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: KeepingChange): Promise<KeepingSettings> => (await api.PUT('/api/v1/admin/keeping', { body })).data!,
    onSuccess: (settings) => {
      queryClient.setQueryData(KEEPING, settings);
      void queryClient.invalidateQueries({ queryKey: ['archive'] });
    },
  });
}

/** What an admin should look at, from the audit log of seven days. */
export function useSecurityAlerts(enabled = true) {
  return useQuery({ queryKey: ['audit', 'alerts'], enabled, queryFn: async (): Promise<SecurityAlert[]> => (await api.GET('/api/v1/audit/alerts')).data ?? [] });
}

const SESSIONS_KEY = ['me', 'sessions'];

/** The browsers where the user is signed in, this one first. */
export function useMySessions() {
  return useQuery({ queryKey: SESSIONS_KEY, queryFn: async (): Promise<OpenSession[]> => (await api.GET('/api/v1/me/sessions')).data ?? [] });
}

export function useEndSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.DELETE('/api/v1/me/sessions/{session_id}', { params: { path: { session_id: id } } });
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: SESSIONS_KEY }),
  });
}
