import { SpendButton } from '../spend/SpendButton';
import { Play } from 'lucide-react';
import { useContinueRun } from '../api/queries';
import { useAccess } from '../auth/session';
import { useToast } from '../components/ui';
import { t } from '../i18n';

/** Starts a new run with the answers of one that stopped or failed: only the missing rows ask the model. */
export function ContinueRunButton({ runId, project, label, onContinue }: { runId: string; project: string; /** In place of the usual words, e.g. how many are left. */ label?: string; onContinue: (runId: string) => void }) {
  const access = useAccess();
  const toast = useToast();
  const resume = useContinueRun();
  if (!access?.canIn('run.create', access.teamOf(project), project)) return null;
  const click = () =>
    resume.mutate(runId, {
      onSuccess: (accepted) => onContinue(accepted.run_id),
      onError: (error) => toast(error.message, 'error'),
    });
  return (
    <SpendButton project={project} work={() => ({ rest_of: runId })} variant="primary" className="min-h-[38px]" busy={resume.isPending} onSpend={click} title={t('Continue in a new run')} hint={t('Keeps the answers it has and asks only for the rest.')}>
      <Play aria-hidden className="size-4" /> {label ?? t('Continue in a new run')}
    </SpendButton>
  );
}
