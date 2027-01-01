import { useState } from 'react';
import type { EstimateRequest } from '../api/types';
import { Button, Modal, Spinner } from '../components/ui';
import type { ButtonProps } from '../components/ui/Button';
import { t } from '../i18n';
import { useEstimate } from './api';
import { EstimateView } from './EstimateView';

interface SpendButtonProps extends Omit<ButtonProps, 'onClick' | 'type'> {
  project: string;
  /** What the button starts. Read at the click. */
  work: () => EstimateRequest;
  /** The title of the window, e.g. "Run gate". */
  title: string;
  /** The tooltip of the button. */
  hint?: string;
  onSpend: () => void;
}

/** A button that starts work with many model requests. It shows the tokens and the cost first. */
export function SpendButton({ project, work, title, hint, onSpend, ...button }: SpendButtonProps) {
  const [asked, setAsked] = useState<EstimateRequest | null>(null);
  return (
    <>
      <Button {...button} title={hint} onClick={() => setAsked(work())} />
      {asked && (
        <SpendWindow
          project={project}
          work={asked}
          title={title}
          onClose={() => setAsked(null)}
          onStart={() => {
            setAsked(null);
            onSpend();
          }}
        />
      )}
    </>
  );
}

function SpendWindow({ project, work, title, onClose, onStart }: { project: string; work: EstimateRequest; title: string; onClose: () => void; onStart: () => void }) {
  const estimate = useEstimate(project, work);
  return (
    <Modal wide title={title} onClose={onClose}>
      <div className="flex flex-col gap-5">
        {estimate.isPending ? <Spinner /> : estimate.data ? <EstimateView estimate={estimate.data} /> : <Unknown error={estimate.error} />}
        <div className="flex justify-end gap-3 border-t border-line pt-4">
          <Button onClick={onClose}>{t('Cancel')}</Button>
          <Button variant="primary" disabled={estimate.isPending || estimate.data?.tokens_left === 0} onClick={onStart}>
            {t('Start it')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/** Mostly the reason why the work will not start at all, e.g. too few questions. */
function Unknown({ error }: { error: Error | null }) {
  return (
    <div className="flex flex-col gap-2 text-sm">
      <p className="text-ink-soft">{t('The tokens of this work are not known before it starts.')}</p>
      {error && <p className="text-warn">{error.message}</p>}
    </div>
  );
}
