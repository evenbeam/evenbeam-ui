import { useDescribe, useRenameAsset, useUpdateAgent, useUpdateTeam } from '../api/edits';
import { useTeams } from '../api/queries';
import type { Agent, DescriptionChange, Team } from '../api/types';
import { t } from '../i18n';
import { EditButton } from './EditButton';

/** The owner, the on-call contact and the description of an agent. */
export function EditAgent({ agent }: { agent: Agent }) {
  const update = useUpdateAgent(agent);
  const team = useTeams().data?.find((item) => item.slug === agent.team);
  const people = [...new Set([...(agent.owner ? [agent.owner] : []), ...Object.keys(team?.members ?? {})])].sort();
  return (
    <EditButton
      name={agent.slug}
      onSave={(change) => update.mutateAsync(change)}
      fields={[
        { key: 'owner', label: t('Owner'), value: agent.owner ?? '', options: agent.owner ? people : ['', ...people] },
        { key: 'on_call', label: t('On call'), value: agent.on_call, hint: t('Who to ask when it fails: a channel, a name or a phone.') },
        { key: 'description', label: t('Description'), value: agent.description, long: true },
      ]}
    />
  );
}

export function EditTeam({ team }: { team: Team }) {
  const update = useUpdateTeam(team.slug);
  return <EditButton name={team.name} onSave={(change) => update.mutateAsync(change)} fields={[{ key: 'name', label: t('Name'), value: team.name, required: true }]} />;
}

/** The name and the description of a dataset or a corpus. */
export function EditAsset({ id, name, description }: { id: number; name: string; description: string }) {
  const rename = useRenameAsset();
  const describe = useDescribe();
  const key = String(id);
  const save = async (change: Record<string, string>) => {
    if (change.name !== undefined) await rename.mutateAsync({ key, name: change.name });
    if (change.description !== undefined) await describe.mutateAsync({ kind: 'asset', key, description: change.description });
  };
  return (
    <EditButton
      small
      name={name}
      onSave={save}
      fields={[
        { key: 'name', label: t('Name'), value: name, required: true, max: 100, hint: t('Lowercase letters, digits, dots, dashes and underscores.') },
        { key: 'description', label: t('Description'), value: description, long: true },
      ]}
    />
  );
}

/** The description of a prompt or a workflow. */
export function EditDescription({ kind, id, name, description }: { kind: DescriptionChange['kind']; id: number; name: string; description: string }) {
  const describe = useDescribe();
  return (
    <EditButton
      small
      name={name}
      onSave={(change) => describe.mutateAsync({ kind, key: String(id), description: change.description })}
      fields={[{ key: 'description', label: t('Description'), value: description, long: true }]}
    />
  );
}
