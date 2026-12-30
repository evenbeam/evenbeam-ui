import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ServerText } from '../api/serverText';
import { OwnQuestions } from '../agent/OwnQuestions';
import { WhyRows } from '../agent/WhyRows';
import { useAgentDatasets, useAssets, useGateSettings, useSaveGateSettings } from '../api/queries';
import type { Agent, GateSettingsView } from '../api/types';
import { useAccess } from '../auth/session';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Button, Card, CardHeader, ErrorState, Mono, SelectField, Spinner, Table, Td, Th, useToast, VerdictBadge } from '../components/ui';
import { formatDate } from '../lib/format';
import { cn } from '../lib/utils';
import { t } from '../i18n';

/**
 * The dataset versions that the agent's gates read: which sha256 each gate
 * ran with, how many gates and the last verdict. The current one is first.
 */
export function AgentDatasetsCard({ agent }: { agent: Agent }) {
  const datasets = useAgentDatasets(agent.project, agent.slug);
  const settings = useGateSettings(agent.project, agent.slug).data;
  const current = datasets.data?.versions.find((use) => use.current);
  const warning = settings && OwnQuestions.of(settings).warning;
  const canEdit = useAccess()?.canIn('agent.update', agent.team ?? null, agent.project) ?? false;

  return (
    <Card>
      <CardHeader title={t('Datasets')} actions={datasets.data && <span className="text-xs text-ink-muted">{t('suite')} {datasets.data.suite}</span>} />
      {warning && (
        <div className="flex flex-col gap-1.5 border-b border-line px-[18px] py-3">
          <p role="status" className="text-sm text-warn">
            {warning}
          </p>
          <WhyRows questions={OwnQuestions.of(settings)} />
        </div>
      )}
      {Boolean(settings?.dataset_warnings?.length) && (
        <ul className="border-b border-line px-[18px] py-3 text-sm text-warn">
          {settings!.dataset_warnings!.map((text) => (
            <li key={text}>{ServerText.say(text)}</li>
          ))}
        </ul>
      )}
      {datasets.error ? (
        <div className="p-4">
          <ErrorState error={datasets.error} />
        </div>
      ) : datasets.isPending ? (
        <Spinner />
      ) : datasets.data.versions.length === 0 ? null : (
        <Table pills>
          <thead>
            <tr>
              <Th>{t('Dataset version')}</Th>
              <Th>{t('sha256')}</Th>
              <Th>{t('Rows')}</Th>
              <Th>{t('Gates')}</Th>
              <Th>{t('Last verdict')}</Th>
            </tr>
          </thead>
          <tbody>
            {datasets.data.versions.map((use) => (
              <tr key={use.sha256} className="hover:bg-raised/50">
                <Td>
                  {use.asset_id !== null && use.asset_id !== undefined ? (
                    <Link to={`/datasets?tab=dataset&id=${use.asset_id}&v=${use.number}`} className="text-ink hover:text-link">
                      <Mono>{use.label}</Mono>
                    </Link>
                  ) : (
                    <Mono>{use.label}</Mono>
                  )}
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {use.source === 'suite' ? t('sample questions, not of this agent') : t('uploaded')}
                    {use.current && t(' · current: the next gate reads it')}
                  </p>
                </Td>
                <Td>
                  <Mono title={use.sha256}>{use.sha256.slice(0, 12)}</Mono>
                </Td>
                <Td>{use.rows ?? <span className="text-ink-muted">-</span>}</Td>
                <Td>{use.gates}</Td>
                <Td>
                  {use.last_gate_id ? (
                    <Link to={`/gates/${use.last_gate_id}`} className="inline-flex items-center gap-2">
                      {use.source === 'suite' ? t('gate #{0}', use.last_gate_id) : <VerdictBadge verdict={use.last_verdict} />}
                      {use.last_at && <span className="text-xs text-ink-muted">{formatDate(use.last_at)}</span>}
                    </Link>
                  ) : (
                    <span className="text-ink-muted">{t('no gate yet')}</span>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {canEdit && settings && <ChooseQuestions agent={agent} settings={settings} rows={current ? `/datasets?tab=dataset&id=${current.asset_id}&v=${current.number}#rows` : null} />}
    </Card>
  );
}

/** Which dataset of the project the gates of the agent ask. */
function ChooseQuestions({ agent, settings, rows }: { agent: Agent; settings: GateSettingsView; /** Where the rows of its dataset are. */ rows: string | null }) {
  const assets = useAssets('dataset', agent.project).data;
  const save = useSaveGateSettings(agent.project, agent.slug);
  const toast = useToast();
  const [picked, setPicked] = useState('');
  const questions = OwnQuestions.of(settings);
  const now = settings.settings.dataset ?? settings.dataset?.split('@')[0];
  const others = (assets ?? []).filter((asset) => asset.latest && asset.name !== now);
  const name = picked || others[0]?.name || '';
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(
      { ...settings.settings, dataset: name, dataset_version_id: null },
      {
        onSuccess: () => toast(t('The gates of {0} ask {1} now.', agent.slug, name), 'success'),
        onError: (error) => toast(error.message, 'error'),
      },
    );
  };
  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3 border-t border-line p-4">
      {rows && (
        <Link to={rows} className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS[questions.few ? 'primary' : 'secondary'])}>
          {t('Add questions')}
        </Link>
      )}
      {others.length > 0 && (
        <>
          <div className="w-72">
            <SelectField label={questions.none ? t('Questions of this agent') : t('Ask another dataset')} value={name} onChange={(event) => setPicked(event.target.value)}>
              {others.map((asset) => (
                <option key={asset.id} value={asset.name}>
                  {t('{0} · {1} rows', asset.name, asset.latest?.rows ?? 0)}
                </option>
              ))}
            </SelectField>
          </div>
          <Button type="submit" variant={questions.none ? 'primary' : 'secondary'} busy={save.isPending}>
            {t('Use these questions')}
          </Button>
        </>
      )}
      <Link to={`/datasets?tab=dataset&for=${agent.project}/${agent.slug}#upload`} className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS[questions.none && others.length === 0 ? 'primary' : 'secondary'])}>
        {t('Upload a file')}
      </Link>
    </form>
  );
}
