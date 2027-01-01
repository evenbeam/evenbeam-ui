import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useGateSettings, useModels } from '../api/queries';
import { useCheckServices } from '../api/suites';
import type { Agent, CheckServiceRecord, Version } from '../api/types';
import { ArchiveButton } from '../archive/ArchiveButton';
import { useAccess } from '../auth/session';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Button, Card, CardHeader, Spinner, StateChip, type StateTone } from '../components/ui';
import { EditAgent } from '../edit/details';
import { t } from '../i18n';
import { formatPercent } from '../lib/format';
import { cn } from '../lib/utils';
import { ChooseDataset } from './ChooseDataset';
import { LimitsWindow } from './LimitsWindow';
import { MarginWindow } from './MarginWindow';
import { OwnQuestions } from './OwnQuestions';
import { ServiceWindow } from './ServiceWindow';
import { SettingRow } from './SettingRow';

type Open = 'limits' | 'dataset' | 'margin' | 'service';

const SERVICE: Record<CheckServiceRecord['state'], { word: string; tone: StateTone }> = {
  asked: { word: t('WAITS FOR ADMIN'), tone: 'wait' },
  allowed: { word: t('ALLOWED'), tone: 'good' },
  refused: { word: t('REFUSED'), tone: 'bad' },
};

/** Everything that a lead sets on an agent, one line for each thing (canvas: Agent, Settings). */
export function SettingsTab({ agent, version, production }: { agent: Agent; version: Version; production: Version | undefined }) {
  const navigate = useNavigate();
  const settings = useGateSettings(agent.project, agent.slug);
  const places = useModels().data?.details;
  const services = useCheckServices(agent.project).data ?? [];
  const access = useAccess();
  const canEdit = access?.canIn('agent.update', agent.team ?? null, agent.project) ?? false;
  const canChangeModel = (access?.canIn('version.create', agent.team ?? null, agent.project) && access.canIn('gate.run', agent.team ?? null, agent.project)) ?? false;
  const [open, setOpen] = useState<Open | null>(null);
  if (settings.isPending) return <Spinner />;
  // A 404 means that the suite with the name of the agent type does not exist yet.
  const view = settings.data;
  const questions = view && OwnQuestions.of(view);
  const limit = view && { ...view.suite_rates, ...view.settings.rates }.match;
  const margin = view?.settings.margin ?? view?.suite_margin;
  const place = places?.find((item) => item.name === version.spec.model);
  const judge = view?.settings.judge ?? view?.suite_judge;
  const agreement = view?.settings.judge_agreement;
  const serviceName = (view?.settings.service ?? view?.suite_service)?.name;
  const service = services.find((item) => item.name === serviceName) ?? services[0];
  const page = `/agents/${agent.project}/${agent.slug}`;
  const link = cn(BUTTON_BASE, BUTTON_SIZES.sm, BUTTON_VARIANTS.secondary);
  const change = (what: Open, name: string) =>
    canEdit && (
      <Button size="sm" aria-label={`${t('Change')}: ${name}`} onClick={() => setOpen(what)}>
        {t('Change')}
      </Button>
    );
  return (
    <>
      <div className="grid items-stretch gap-3.5 lg:grid-cols-2">
        <Card>
          <CardHeader title={t('Gate')} />
          <ul>
            <SettingRow name={t('Model')} value={place?.local ? t('{0} on this computer', version.spec.model) : place?.provider ? t('{0} at {1}', version.spec.model, place.provider) : version.spec.model}>
              {canChangeModel && (
                <Link to={`${page}/model`} className={link} aria-label={`${t('Change')}: ${t('Model')}`}>
                  {t('Change')}
                </Link>
              )}
            </SettingRow>
            <SettingRow name={t('Suite and limit')} value={view ? [view.suite, limit !== undefined && t('accuracy sure of {0}', formatPercent(limit, 0))].filter(Boolean).join(', ') : t('no suite yet')}>
              {change('limits', t('Suite and limit'))}
            </SettingRow>
            <SettingRow name={t('Dataset')} value={questions && !questions.none ? t('{0}, {1} rows', questions.dataset, questions.rows) : t('none yet')}>
              {view && change('dataset', t('Dataset'))}
            </SettingRow>
            {margin !== null && margin !== undefined && (
              <SettingRow name={t('Margin against live')} value={t('at most {0} points worse', Math.round(margin * 100))}>
                {change('margin', t('Margin against live'))}
              </SettingRow>
            )}
          </ul>
        </Card>
        <div className="flex flex-col gap-3.5">
          <Card>
            <CardHeader title={t('Checks of free text')} note={t('the other checks compare words only')} />
            <ul>
              <SettingRow
                name={t('Judge')}
                value={judge ? [t('{0}, at least {1}', judge.model, formatPercent(judge.min_ci_lower, 0)), agreement && t('{0} of {1} the same as a person', agreement.same, agreement.total)].filter(Boolean).join(', ') : t('off, a model that says if an answer is good')}
              >
                <Link to={`${page}/judge`} className={link}>
                  {judge ? t('Open') : t('Choose a judge')}
                </Link>
              </SettingRow>
              <SettingRow name={t('Own check service')} value={service ? [service.name, service.host, service.name !== serviceName && t('not used by this agent')].filter(Boolean).join(', ') : t('off, your own program says if an answer is good')}>
                {service && <StateChip tone={SERVICE[service.state].tone}>{SERVICE[service.state].word}</StateChip>}
                <Button size="sm" onClick={() => setOpen('service')}>
                  {service ? t('Open') : t('Add a service')}
                </Button>
              </SettingRow>
            </ul>
          </Card>
          <Card className="flex-1">
            <CardHeader title={t('Agent')} />
            <ul>
              <SettingRow name={t('Owner and on call')} value={[agent.owner ?? t('no owner'), agent.on_call || t('nobody on call')].join(', ')}>
                {canEdit && <EditAgent agent={agent} text={t('Change')} />}
              </SettingRow>
              <SettingRow name={t('Archive')} value={t('it leaves the lists, nothing is deleted')}>
                {canEdit && (
                  <ArchiveButton
                    thing={{ kind: 'agent', key: agent.slug, project: agent.project }}
                    name={agent.slug}
                    warning={production && t('v{0} is live now. Programs that call it get an error.', production.number)}
                    onDone={() => void navigate('/agents')}
                  />
                )}
              </SettingRow>
            </ul>
          </Card>
        </div>
      </div>
      {open === 'limits' && <LimitsWindow agent={agent} view={view} onClose={() => setOpen(null)} />}
      {open === 'dataset' && view && <ChooseDataset agent={agent} settings={view} onClose={() => setOpen(null)} />}
      {open === 'margin' && view && <MarginWindow agent={agent} view={view} onClose={() => setOpen(null)} />}
      {open === 'service' && <ServiceWindow agent={agent} view={view} onClose={() => setOpen(null)} />}
    </>
  );
}
