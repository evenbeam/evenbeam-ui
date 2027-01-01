import { Archive, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { useArchive, type ThingRef } from '../api/archive';
import { Button, InfoBox, Modal, TextField, useToast, WindowFoot } from '../components/ui';
import { t } from '../i18n';

interface ArchiveButtonProps {
  thing: ThingRef;
  name: string;
  /** Only the icon, for a row of a list. */
  small?: boolean;
  /** What stops working. Then the user writes the name first. */
  warning?: string;
  onDone?: () => void;
}

/** Asks once, then puts the thing away. It comes back on the page Archive. */
export function ArchiveButton({ thing, name, small = false, warning, onDone }: ArchiveButtonProps) {
  const archive = useArchive();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [written, setWritten] = useState('');
  const [reason, setReason] = useState('');
  const confirm = () =>
    archive.mutate(
      { ...thing, archived: true, reason: reason.trim() },
      {
        onSuccess: () => {
          toast(t('{0} is archived.', name), 'success');
          setAsking(false);
          onDone?.();
        },
        onError: (error) => toast(error.message, 'error'),
      },
    );
  return (
    <>
      <Button size="sm" variant={small ? 'ghost' : 'secondary'} onClick={() => setAsking(true)} aria-label={t('Archive {0}', name)} title={t('Archive {0}', name)}>
        <Archive aria-hidden className="size-4" />
        {!small && t('Archive it')}
      </Button>
      {asking && (
        <Modal size="md" title={t('Archive {0}?', name)} onClose={() => setAsking(false)}>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              confirm();
            }}
          >
            {warning && <p className="text-sm text-ink-soft">{warning}</p>}
            <InfoBox Icon={Undo2}>{t('Nothing is deleted. You can bring it back from the archive until its day there.')}</InfoBox>
            <TextField label={t('Why (optional)')} value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />
            {warning && <TextField label={t('Write the name to continue')} placeholder={name} value={written} onChange={(event) => setWritten(event.target.value)} />}
            <WindowFoot onCancel={() => setAsking(false)}>
              <Button type="submit" variant={warning ? 'secondary' : 'primary'} busy={archive.isPending} disabled={Boolean(warning) && written.trim() !== name}>
                <Archive aria-hidden className="size-4" /> {t('Archive {0}', name)}
              </Button>
            </WindowFoot>
          </form>
        </Modal>
      )}
    </>
  );
}
