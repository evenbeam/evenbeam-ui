import { useState, type FormEvent } from 'react';
import { useSaveGateSettings } from '../api/queries';
import type { Agent, GateSettingsView } from '../api/types';
import { Button, ErrorState, InfoBox, Modal, TextField, useToast, WindowFoot } from '../components/ui';
import { t } from '../i18n';
import { Info } from 'lucide-react';
import { OwnQuestions } from './OwnQuestions';

/** How much worse than the live version is still good. */
export function MarginWindow({ agent, view, onClose }: { agent: Agent; view: GateSettingsView; onClose: () => void }) {
  const toast = useToast();
  const save = useSaveGateSettings(agent.project, agent.slug);
  const most = Math.round((view.suite_margin ?? 0) * 100);
  const [points, setPoints] = useState(String(Math.round((view.settings.margin ?? view.suite_margin ?? 0) * 100)));
  const value = Number(points);
  const good = points.trim() !== '' && value >= 0 && value <= most;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(
      { ...view.settings, margin: value === most ? null : value / 100 },
      {
        onSuccess: () => {
          toast(t('Gate settings saved. The next gate uses them.'), 'success');
          onClose();
        },
      },
    );
  };
  return (
    <Modal title={t('Margin against live')} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField label={t('At most so many points worse')} type="number" min={0} max={most} step={1} value={points} onChange={(event) => setPoints(event.target.value)} hint={t('Suite: {0}. Only lower is allowed.', most)} />
        {good && value > 0 && <InfoBox Icon={Info}>{t('A gate needs at least {0} questions to show this.', OwnQuestions.pairs(value / 100))}</InfoBox>}
        {save.error && <ErrorState error={save.error} />}
        <WindowFoot onCancel={onClose}>
          <Button type="submit" variant="primary" busy={save.isPending} disabled={!good}>
            {t('Save')}
          </Button>
        </WindowFoot>
      </form>
    </Modal>
  );
}
