import { useState } from 'react';
import { Button, Modal, TextField, WindowFoot } from '../components/ui';
import { t } from '../i18n';
import { WritesTo } from '../projects/WritesTo';

/** The name and a note for a new version of the workflow. */
export function SaveWindow({ name, next, busy, onName, onSave, onClose }: { name: string; /** The number that it gets. */ next: number; busy: boolean; onName: (name: string) => void; onSave: (note: string) => void; onClose: () => void }) {
  const [note, setNote] = useState('');
  return (
    <Modal title={t('Save the workflow')} note={next > 1 ? t('It becomes v{0}. The older versions stay.', next) : t('It becomes v1. You find it under Open.')} onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          onSave(note.trim());
        }}
      >
        <TextField label={t('Name')} value={name} maxLength={100} onChange={(event) => onName(event.target.value)} />
        <TextField label={t('What changed? (optional)')} value={note} maxLength={200} onChange={(event) => setNote(event.target.value)} />
        <WindowFoot onCancel={onClose}>
          <WritesTo />
          <Button type="submit" variant="primary" busy={busy} disabled={!name.trim()}>
            {t('Save as v{0}', next)}
          </Button>
        </WindowFoot>
      </form>
    </Modal>
  );
}
