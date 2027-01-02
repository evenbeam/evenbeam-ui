import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api } from '../api/client';
import { keys, useUsers } from '../api/queries';
import { Button, ErrorState, Modal, SelectField, TextField, useToast, WindowFoot } from '../components/ui';
import { t } from '../i18n';

/** The form of the admin for a new team and its first lead. */
export function CreateTeam({ onClose, onCreated }: { onClose: () => void; onCreated: (slug: string) => void }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [lead, setLead] = useState('');
  const users = useUsers(true);
  const create = useMutation({
    mutationFn: async () => (await api.POST('/api/v1/teams', { body: { slug, name, lead: lead || null } })).data,
    onSuccess: () => {
      setSlug('');
      setName('');
      setLead('');
      toast(t('Team {0} created.', slug), 'success');
      void queryClient.invalidateQueries({ queryKey: keys.teams });
      onCreated(slug);
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate();
  };
  return (
    <Modal size="md" title={t('New team')} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField label={t('Name')} required value={name} onChange={(e) => setName(e.target.value)} />
        <TextField label={t('Address')} required pattern="[a-z0-9\-]+" hint={t('Lowercase letters, digits and dashes.')} value={slug} onChange={(e) => setSlug(e.target.value)} />
        <SelectField label={t('Lead')} hint={t('The lead adds the members and can change the rules of the team.')} value={lead} onChange={(e) => setLead(e.target.value)}>
          <option value="">{t('Choose later')}</option>
          {(users.data ?? [])
            .filter((user) => user.is_active)
            .map((user) => (
              <option key={user.id} value={user.username}>
                {user.display_name || user.username}
              </option>
            ))}
        </SelectField>
        {create.error && <ErrorState error={create.error} />}
        <WindowFoot onCancel={onClose}>
          <Button type="submit" variant="primary" busy={create.isPending}>
            {t('Create the team')}
          </Button>
        </WindowFoot>
      </form>
    </Modal>
  );
}
