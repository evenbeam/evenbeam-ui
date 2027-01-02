import { Check, Clock, Play, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAssets, useGateSettings, useSaveGateSettings, useStartGate, useSuite, useSuites } from '../api/queries';
import type { Agent, Estimate, Version } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, ErrorState, Facts, InfoBox, Modal, SelectField, WindowFoot, type Fact } from '../components/ui';
import { AssetOptions } from '../data/AssetOptions';
import { t } from '../i18n';
import { useEstimate } from '../spend/api';
import { Spend } from '../spend/Spend';
import { OwnQuestions } from './OwnQuestions';
import type { VersionResults } from './VersionResults';
import { WhyRows } from './WhyRows';

interface RunGateWindowProps {
  agent: Agent;
  /** The newest first. */
  versions: Version[];
  results: VersionResults;
  number: number;
  onClose: () => void;
}

/** One gate: of which version, with which questions, against what, and what it costs (canvas: Run a gate). */
export function RunGateWindow({ agent, versions, results, number: first, onClose }: RunGateWindowProps) {
  const navigate = useNavigate();
  const settings = useGateSettings(agent.project, agent.slug);
  const suites = useSuites(agent.project).data ?? [];
  const datasets = useAssets('dataset', agent.project).data ?? [];
  const canEdit = useAccess()?.canIn('agent.update', agent.team, agent.project) ?? false;
  const saveSettings = useSaveGateSettings(agent.project, agent.slug);
  const start = useStartGate();
  const [number, setNumber] = useState(first);
  const [suite, setSuite] = useState('');
  const [against, setAgainst] = useState('');
  const production = versions.find((version) => version.stage === 'production');
  const others = versions.filter((version) => version.number !== number);
  const chosen = suite || settings.data?.suite.split('@')[0] || (suites.includes(agent.type) ? agent.type : suites[0]) || '';
  const compared = against || (production && production.number !== number ? String(production.number) : 'none');
  const baseline = compared === 'none' ? null : compared === String(production?.number) ? 'production' : Number(compared);
  const questions = settings.data && OwnQuestions.of(settings.data);
  const estimate = useEstimate(agent.project, chosen && questions && !questions.none ? { gate: { agent: agent.slug, version: number, suite: chosen, baseline } } : null);
  const concurrency = useSuite(chosen || null, agent.project).data?.suite.concurrency ?? 1;
  const usual = results.measured(number)?.summary?.latency ?? versions.map((version) => results.measured(version.number)?.summary?.latency).find(Boolean);
  const change = (name: string) => settings.data && saveSettings.mutate({ ...settings.data.settings, dataset: name, dataset_version_id: null });
  const now = settings.data?.settings.dataset ?? questions?.dataset?.split('@')[0] ?? '';
  const run = () => start.mutate({ project: agent.project, agent: agent.slug, number, suite: chosen, baseline }, { onSuccess: (gate) => navigate(`/gates/${gate.id}`) });
  return (
    <Modal size="md" title={t('Run a gate')} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <SelectField label={t('Version')} value={number} onChange={(event) => setNumber(Number(event.target.value))}>
          {versions
            .filter((version) => version.stage !== 'retired')
            .map((version) => (
              <option key={version.number} value={version.number}>
                {[`v${version.number}`, t(version.stage), version.spec.model].join(', ')}
              </option>
            ))}
        </SelectField>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField search label={t('Dataset')} value={now} disabled={!canEdit || saveSettings.isPending} onChange={(event) => change(event.target.value)} hint={now ? undefined : t('The next gates use it too.')}>
            {!now && <option value="">{t('choose the questions')}</option>}
            {now && !datasets.some((asset) => asset.name === now) && <option value={now}>{questions?.dataset}</option>}
            <AssetOptions assets={datasets.filter((asset) => asset.latest)} keyOf={(asset) => asset.name} versions />
          </SelectField>
          <SelectField label={t('Compare with')} value={compared} onChange={(event) => setAgainst(event.target.value)}>
            {others.map((version) => (
              <option key={version.number} value={version.number}>
                {[`v${version.number}`, version.stage === 'production' ? t('live now') : t(version.stage)].join(', ')}
              </option>
            ))}
            <option value="none">{t('nothing')}</option>
          </SelectField>
        </div>
        {suites.length > 1 && (
          <SelectField label={t('Suite')} value={chosen} onChange={(event) => setSuite(event.target.value)}>
            {suites.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </SelectField>
        )}
        {questions?.warning ? (
          <InfoBox Icon={TriangleAlert} tone="warn">
            <span role="status">{questions.warning}</span>{' '}
            <Link to={`/agents/${agent.project}/${agent.slug}?v=${number}&tab=datasets`} onClick={onClose} className="text-link hover:underline">
              {t('Add questions')}
            </Link>
            {questions.few && <WhyRows questions={questions} />}
          </InfoBox>
        ) : (
          questions && <Facts facts={factsOf(questions, estimate.data, usual?.p50, concurrency)} />
        )}
        {start.error && <ErrorState error={start.error} />}
        {saveSettings.error && <ErrorState error={saveSettings.error} />}
        <WindowFoot onCancel={onClose}>
          <Button variant="primary" busy={start.isPending} disabled={!chosen || !questions || questions.none || estimate.data?.tokens_left === 0} onClick={run}>
            <Play aria-hidden className="size-4" /> {t('Run gate')}
          </Button>
        </WindowFoot>
      </div>
    </Modal>
  );
}

function factsOf(questions: OwnQuestions, estimate: Estimate | undefined, seconds: number | undefined, concurrency: number): Fact[] {
  const facts: Fact[] = [
    {
      name: t('Questions'),
      value: estimate && questions.rows ? t('{0}, {1} calls of the model', questions.rows, estimate.calls.toLocaleString()) : questions.rows,
      end: (
        <span className="flex items-center gap-1.5 text-ink">
          <Check aria-hidden className="size-4 text-done" /> {t('enough')}
        </span>
      ),
    },
  ];
  if (!estimate) return facts;
  const { tokens, tokens_left: left, cost } = estimate;
  facts.push({
    name: t('Tokens'),
    value: t('about {0}', tokens.toLocaleString()),
    end: left != null && (
      <span role="status" className={left < tokens ? 'font-semibold text-fail' : undefined}>
        {left === 0 ? t('You have no tokens left today. They come back at 00:00 UTC.') : left < tokens ? t('only {0} left today, it will stop before its end', left.toLocaleString()) : t('{0} left today', left.toLocaleString())}
      </span>
    ),
  });
  if (cost != null) facts.push({ name: t('Cost'), value: Spend.cost(cost) });
  if (seconds) facts.push({ name: t('Time'), value: durationOf((estimate.calls * seconds) / Math.max(1, concurrency)) });
  const asleep = estimate.models.filter((model) => model.asleep).map((model) => model.model);
  if (asleep.length)
    facts.push({
      name: t('Model'),
      value: t('{0} sleeps, the first answer takes longer', asleep.join(', ')),
      end: (
        <span className="flex items-center gap-1.5 text-ink">
          <Clock aria-hidden className="size-4 text-link" /> {t('cold')}
        </span>
      ),
    });
  return facts;
}

function durationOf(seconds: number): string {
  return seconds < 90 ? t('about {0} s', Math.max(10, Math.round(seconds / 10) * 10)) : t('about {0} min', Math.round(seconds / 60));
}
