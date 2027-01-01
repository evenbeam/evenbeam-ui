import { SpendButton } from '../spend/SpendButton';
import { TokensLeft } from '../projects/TokensLeft';
import { Play } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useGateSettings, useStartGate, useSuites } from '../api/queries';
import type { Agent, Version } from '../api/types';
import { Button, Card, SelectField, useToast } from '../components/ui';
import { t } from '../i18n';
import { OwnQuestions } from './OwnQuestions';
import { WhyRows } from './WhyRows';

/** Starts a gate of a version: the suite and the version to compare with. */
export function RunGateForm({ agent, version, production, versions }: { agent: Agent; version: Version; production: Version | undefined; versions: Version[] }) {
  const toast = useToast();
  const navigate = useNavigate();
  const suites = useSuites();
  const start = useStartGate();
  const settings = useGateSettings(agent.project, agent.slug);
  const questions = settings.data && OwnQuestions.of(settings.data);
  const own = settings.data?.suite.split('@')[0];
  const [suite, setSuite] = useState('');
  // "production", a version number as text, or "none".
  const [baseline, setBaseline] = useState('production');
  const chosen = suite || own || (suites.data?.includes(agent.type) ? agent.type : suites.data?.[0]) || '';
  const against = baseline === 'none' ? null : baseline === 'production' ? 'production' : Number(baseline);
  const run = () =>
    start.mutate(
      {
        project: agent.project,
        agent: agent.slug,
        number: version.number,
        suite: chosen,
        baseline: against,
      },
      {
        onSuccess: (gate) => navigate(`/gates/${gate.id}`),
        onError: (error) => toast(error.message, 'error'),
      },
    );
  return (
    <Card id="run-gate" className="flex scroll-mt-24 flex-wrap items-end gap-3 p-5">
      <div className="w-56">
        <SelectField label={t('Suite')} value={chosen} onChange={(event) => setSuite(event.target.value)}>
          {(suites.data ?? []).map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </SelectField>
      </div>
      <div className="w-56">
        <SelectField label={t('Baseline')} value={baseline} onChange={(event) => setBaseline(event.target.value)}>
          <option value="production">{t('Production version')}</option>
          {versions
            .filter((item) => item.number !== version.number)
            .map((item) => (
              <option key={item.number} value={item.number}>
                v{item.number} ({item.stage})
              </option>
            ))}
          <option value="none">{t('None: thresholds only')}</option>
        </SelectField>
      </div>
      <SpendButton
        project={agent.project}
        work={() => ({ gate: { agent: agent.slug, version: version.number, suite: chosen, baseline: against } })}
        title={t('Run gate')}
        variant="primary"
        onSpend={run}
        busy={start.isPending} disabled={!chosen || !questions || questions.none}>
        <Play aria-hidden className="size-4" /> {t('Run gate')}
      </SpendButton>
      <TokensLeft project={agent.project} />
      {questions?.warning && (
        <p role="status" className="w-full text-[13px] text-warn">
          {questions.warning}{' '}
          <Link to={`?v=${version.number}&tab=datasets`} className="text-link hover:underline">
            {t('Add questions')}
          </Link>
        </p>
      )}
      {questions?.few && <WhyRows questions={questions} />}
      <p className="text-xs text-ink-muted">
        {questions && !questions.none ? t('It asks the {0} questions of {1}. ', questions.rows, questions.dataset) : ''}
        {baseline === 'none'
          ? t('The gate checks thresholds only.')
          : baseline !== 'production'
            ? t('Compares with v{0}.', baseline)
            : production && production.number !== version.number
              ? t('Compares with production v{0}.', production.number)
              : t('No other production version: the gate checks thresholds only.')}
      </p>
    </Card>
  );
}
