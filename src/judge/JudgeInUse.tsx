import { useSaveGateSettings } from '../api/queries';
import type { Agent, GateSettings, GateSettingsView } from '../api/types';
import { Button, Card, StateBar, useToast } from '../components/ui';
import { t } from '../i18n';
import { LowEnd } from './LowEnd';

/** The judge that decides now: its question, its proof and its limit. */
export function JudgeInUse({ agent, view, canEdit, onChange }: { agent: Agent; view: GateSettingsView; canEdit: boolean; onChange: () => void }) {
  const save = useSaveGateSettings(agent.project, agent.slug);
  const toast = useToast();
  const { settings } = view;
  const judge = (settings.judge ?? view.suite_judge)!;
  const proof = settings.judge_agreement;
  const put = (change: Partial<GateSettings>) =>
    save.mutate({ ...settings, ...change }, { onSuccess: () => toast(t('Gate settings saved. The next gate uses them.'), 'success'), onError: (error) => toast(error.message, 'error') });
  return (
    <>
      <StateBar label={t('State')} state={t('IN THE GATE')} tone="good" line={t('{0} judges each answer from the next gate on', judge.model)}>
        {settings.judge && canEdit && (
          <Button busy={save.isPending} onClick={() => put({ judge: null, judge_agreement: null })}>
            {t('Take it out')}
          </Button>
        )}
        {canEdit && <Button onClick={onChange}>{t('Choose another judge')}</Button>}
      </StateBar>
      <Card className="grid max-w-[860px] gap-4 p-5 text-sm">
        <div>
          <h2 className="text-xs text-ink-muted">{t('Question to the judge')}</h2>
          <p className="mt-1 whitespace-pre-wrap text-strong">{judge.question}</p>
        </div>
        {proof && <p className="text-ink-soft">{t('{0} of {1} the same as a person', proof.same, proof.total)}</p>}
        {settings.judge && <LowEnd value={judge.min_ci_lower} disabled={!canEdit || save.isPending} onChange={(min_ci_lower) => put({ judge: { ...judge, min_ci_lower } })} />}
      </Card>
    </>
  );
}
