import { useEffect, useState, type FormEvent } from 'react';
import { useConfirmPassword } from '../api/accounts';
import { confirmation } from '../auth/confirmation';
import { Button, Modal, TextField } from '../components/ui';
import { t } from '../i18n';

/** The window that asks for the password before a sensitive action. */
export function ConfirmPassword() {
  const [answer, setAnswer] = useState<((confirmed: boolean) => void) | null>(null);
  useEffect(() => confirmation.listen(() => new Promise((resolve) => setAnswer(() => resolve))), []);
  if (!answer) return null;
  const done = (confirmed: boolean) => {
    setAnswer(null);
    answer(confirmed);
  };
  return <PasswordWindow onDone={done} />;
}

function PasswordWindow({ onDone }: { onDone: (confirmed: boolean) => void }) {
  const confirm = useConfirmPassword();
  const [password, setPassword] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    // A portal sends its events to the page around it too.
    event.stopPropagation();
    confirm.mutate(password, { onSuccess: () => onDone(true) });
  };
  return (
    <Modal title={t('Is it you?')} onClose={() => onDone(false)}>
      <form onSubmit={submit} className="flex flex-col gap-4 text-sm text-ink-soft">
        <p>{t('This action needs your password. Evenbeam does not ask again for 15 minutes.')}</p>
        <TextField label={t('Your password')} type="password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} error={confirm.error?.message} />
        <div className="flex justify-end gap-2">
          <Button onClick={() => onDone(false)}>{t('Cancel')}</Button>
          <Button type="submit" variant="primary" busy={confirm.isPending}>
            {t('Continue')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
