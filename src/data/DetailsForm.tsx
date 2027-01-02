import { useState, type FormEvent, type ReactNode } from 'react';
import { Button, ErrorState, TextAreaField, TextField, useToast } from '../components/ui';
import { t } from '../i18n';

interface DetailsFormProps {
  /** Without it the name cannot change. */
  onRename?: (name: string) => Promise<unknown>;
  onDescribe: (description: string) => Promise<unknown>;
  name: string;
  description: string;
  disabled: boolean;
  /** The archive button. */
  children?: ReactNode;
}

/** The tab Settings of a dataset, a document or a prompt. */
export function DetailsForm({ onRename, onDescribe, name, description, disabled, children }: DetailsFormProps) {
  const toast = useToast();
  const [newName, setName] = useState(name);
  const [text, setText] = useState(description);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const renamed = Boolean(onRename) && newName.trim() !== name;
  const described = text.trim() !== description;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (renamed) await onRename!(newName.trim());
      if (described) await onDescribe(text.trim());
      toast(t('Saved.'), 'success');
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="flex max-w-xl flex-col gap-4">
      {onRename && (
        <TextField
          label={t('Name')}
          required
          maxLength={100}
          disabled={disabled}
          value={newName}
          onChange={(event) => setName(event.target.value)}
          hint={t('Lowercase letters, digits, dots, dashes and underscores.')}
        />
      )}
      <TextAreaField label={t('Description')} rows={3} maxLength={2000} disabled={disabled} value={text} onChange={(event) => setText(event.target.value)} />
      {error !== null && <ErrorState error={error} />}
      {!disabled && (
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" variant="primary" busy={busy} disabled={(!renamed && !described) || !newName.trim()}>
            {t('Save')}
          </Button>
          {children}
        </div>
      )}
    </form>
  );
}
