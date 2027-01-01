import { Check, TriangleAlert, Undo2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useChangeStage, useTeams } from '../api/queries';
import type { Agent, Stage, Version } from '../api/types';
import { Button, ErrorState, InfoBox, Modal, TextAreaField, useToast, WindowFoot } from '../components/ui';
import { Accuracy, AccuracyScale } from '../fleet/Accuracy';
import { t } from '../i18n';
import { ChangeLines } from './VersionChange';
import type { VersionResults } from './VersionResults';

interface StageWindowProps {
  agent: Agent;
  version: Version;
  production: Version | undefined;
  results: VersionResults;
  to: Stage;
  onClose: () => void;
}

/** What changes when a version moves, and why: the note goes to the version and the audit log (canvas: Promote). */
export function StageWindow({ agent, version, production, results, to, onClose }: StageWindowProps) {
  const toast = useToast();
  const stage = useChangeStage();
  const rule = useTeams().data?.find((team) => team.slug === agent.team)?.rollback_needs_gate ?? false;
  const [note, setNote] = useState('');
  const live = to === 'production';
  const rollback = version.stage === 'retired' && version.can_roll_back;
  const gateFirst = rollback && rule && version.last_gate !== 'PASS';
  // Production without a PASS is an admin override: the note is required.
  const override = live && !rollback && version.last_gate !== 'PASS';
  const before = production && production.number !== version.number ? production : undefined;
  const rate = results.rate(version.number);
  const name = `${agent.slug} v${version.number}`;
  const words: Record<Stage, { title: string; note: string; button: string }> = {
    production: {
      title: rollback ? t('Go back to {0}', name) : t('Promote {0}', name),
      note: before ? t('It replaces v{0} at once, no restart.', before.number) : t('It is the first live version.'),
      button: rollback ? t('Go back to this version') : t('Promote to production'),
    },
    candidate: { title: t('Make {0} a candidate', name), note: t('A lead sees it in the inbox and decides.'), button: t('Make candidate') },
    dev: { title: t('Move {0} back to dev', name), note: t('It leaves the inbox of the leads.'), button: t('Back to dev') },
    retired: { title: t('Retire {0}?', name), note: version.stage === 'production' ? t('It is live now. Programs that call the agent get an error.') : t('Nobody can promote it after this.'), button: t('Retire') },
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    stage.mutate(
      { project: agent.project, agent: agent.slug, number: version.number, stage: to, reason: note.trim() },
      {
        onSuccess: () => {
          toast(t('v{0} is now {1}.', version.number, t(to)), 'success');
          onClose();
        },
      },
    );
  };
  return (
    <Modal size="md" title={words[to].title} note={words[to].note} onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-4">
        {live && rate && <Accuracy rate={rate} start={AccuracyScale.start([rate])} />}
        {live && before && (
          <div className="-mx-[18px]">
            <ChangeLines before={before} after={version} results={results} skip={[t('Accuracy')]} />
          </div>
        )}
        <TextAreaField
          label={override || rollback ? t('Why now? (audit log)') : t('Why now? (audit log, optional)')}
          rows={2}
          autoFocus
          value={note}
          required={override || rollback}
          onChange={(event) => setNote(event.target.value)}
        />
        {gateFirst && (
          <InfoBox Icon={TriangleAlert} tone="warn">
            {t('A rule of this team asks for a gate first, and the last gate of v{0} is not PASS.', version.number)}
          </InfoBox>
        )}
        {override && (
          <InfoBox Icon={TriangleAlert} tone="warn">
            {t('Its last gate is not PASS. Only an admin can do this, and the note is required.')}
          </InfoBox>
        )}
        {live && before && !rollback && <InfoBox Icon={Undo2}>{t('v{0} stays ready. Going back takes one click and needs no gate.', before.number)}</InfoBox>}
        {stage.error && <ErrorState error={stage.error} />}
        <WindowFoot onCancel={onClose}>
          <Button type="submit" variant={to === 'retired' ? 'danger' : 'primary'} busy={stage.isPending} disabled={gateFirst}>
            {to !== 'retired' && <Check aria-hidden className="size-4" />} {words[to].button}
          </Button>
        </WindowFoot>
      </form>
    </Modal>
  );
}
