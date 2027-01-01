import { Clock } from 'lucide-react';
import { ChoiceRow } from './ChoiceRow';
import { Facts, Spinner } from '../../components/ui';
import { t } from '../../i18n';
import { useEstimate } from '../../spend/api';
import { Spend } from '../../spend/Spend';
import { FlowSteps } from '../FlowSteps';
import { useDebounced } from '../useDebounced';
import type { SettingsProps } from './NodeSettings';
import { SettingsSplit } from './SettingsSplit';

/** How often each question is asked, and how many at the same time. */
export function AnswersSettings({ node, project, workflow, onChange }: SettingsProps) {
  const { config } = node.data;
  const times = Number(config.reruns ?? 1);
  const together = Number(config.concurrency ?? 4);
  const steps = FlowSteps.of(config);
  const words = (count: number) => (count === 1 ? t('1 time') : t('{0} times', count));
  return (
    <SettingsSplit title={t('What a run costs')} side={<Costs project={project} workflow={workflow} />}>
      {steps && (
        <div className="flex flex-col gap-2">
          <span className="text-sm text-ink">{t('Steps')}</span>
          <ol aria-label={t('Steps')} className="flex flex-wrap items-center gap-2 text-[13px]">
            {steps.map((step) => (
              <li key={step.name} className="rounded-lg border border-line-strong px-2.5 py-1.5">
                <span className="font-semibold text-strong">{step.name}</span> <span className="text-ink-muted">{step.kind === 'search' ? t('Document search') : step.model}</span>
              </li>
            ))}
          </ol>
          <span className="text-xs text-ink-muted">{t('Change the steps in the tab Agent flow.')}</span>
        </div>
      )}
      <ChoiceRow label={t('Ask each question')} hint={t('Two or more show if the answer stays the same.')} value={times} options={[1, 2, 3, 5]} words={words} onChange={(reruns) => onChange({ ...config, reruns })} />
      <ChoiceRow label={t('Calls at the same time')} hint={t('A local model answers a few at a time. More only wait.')} value={together} options={[1, 2, 4, 8, 16]} words={String} onChange={(concurrency) => onChange({ ...config, concurrency })} />
    </SettingsSplit>
  );
}

function Costs({ project, workflow }: { project: string; workflow: SettingsProps['workflow'] }) {
  const estimate = useEstimate(project, useDebounced({ workflow }, 600));
  if (estimate.isPending) return <Spinner />;
  if (!estimate.data) return <p className="text-[13px] text-ink-muted">{estimate.error?.message ?? t('Not known yet.')}</p>;
  const { calls, tokens, tokens_left: left, cost, models } = estimate.data;
  const asleep = models.filter((model) => model.asleep).map((model) => model.model);
  return (
    <>
      <Facts
        facts={[
          { name: t('Calls'), value: calls.toLocaleString() },
          { name: t('Tokens'), value: t('about {0}', tokens.toLocaleString()), end: left !== null && t('{0} left', left.toLocaleString()) },
          { name: t('Cost'), value: cost === null ? t('not known') : cost === 0 ? t('free') : t('about {0}', Spend.cost(cost)) },
        ]}
      />
      {asleep.length > 0 && (
        <p className="flex items-start gap-2 text-[13px] text-ink">
          <Clock aria-hidden className="mt-0.5 size-4 shrink-0 text-link" /> {t('{0} sleeps, the first answer waits until it is awake.', asleep.join(', '))}
        </p>
      )}
    </>
  );
}
