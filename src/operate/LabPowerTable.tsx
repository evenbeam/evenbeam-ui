import { Link } from 'react-router';
import { useSetLabPower } from '../api/platform';
import type { LabMode, LabPower, LabPowerReport, SystemStatus } from '../api/types';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Card, Mono, Segmented, StateBar, StateChip, Table, Td, Th, useToast, Button } from '../components/ui';
import { t } from '../i18n';
import { LABS } from '../layout/navigation';
import { cn } from '../lib/utils';

const MODES: { value: LabMode; label: string }[] = [
  { value: 'always', label: t('Always on') },
  { value: 'needed', label: t('When needed') },
  { value: 'off', label: t('Off') },
];
const gigabytes = (mb: number) => (mb / 1024).toFixed(1);

/** Which labs run all the time, sleep, or are off, without a restart (canvas: Operate, Labs). */
export function LabPowerView({ report, status }: { report: LabPowerReport; status: SystemStatus | undefined }) {
  const save = useSetLabPower();
  const toast = useToast();
  const put = (change: Parameters<typeof save.mutate>[0]) => save.mutate(change, { onSuccess: () => toast(t('Saved, in use now.'), 'success'), onError: (error) => toast(error.message, 'error') });
  const labs = LABS.flatMap((lab) => report.labs.filter((item) => item.name === lab.lab).map((state) => ({ lab, state })));
  const movable = labs.filter(({ state }) => state.installed && state.switchable);
  const missing = labs.filter(({ state }) => state.mode === 'off' && (state.needed_by?.length ?? 0) > 0);
  const silent = labs.filter(({ state }) => state.installed && state.mode === 'always' && status?.labs?.find((item) => item.name === state.name)?.healthy === false);
  const memory = labs.reduce((sum, { state }) => sum + (state.running ? (state.memory_mb ?? 0) : 0), 0);
  const running = labs.filter(({ state }) => state.running).length;
  const all = (mode: LabMode) => movable.length > 0 && movable.every(({ state }) => state.mode === mode);
  return (
    <>
      {missing.length > 0 ? (
        <StateBar
          label={t('State')}
          state={t('A LIVE VERSION NEEDS IT')}
          tone="bad"
          line={t('{0}: its gate cannot run', missing.map(({ lab, state }) => t('{0} uses the {1} lab', state.needed_by!.join(', '), lab.label)).join(', '))}
        >
          <Button variant="primary" busy={save.isPending} onClick={() => put({ modes: Object.fromEntries(missing.map(({ state }) => [state.name, 'needed' as const])) })}>
            {t('Start when needed')}
          </Button>
        </StateBar>
      ) : silent.length > 0 ? (
        <StateBar label={t('State')} state={t('NO ANSWER')} tone="bad" line={t('{0}: gates and workflows that use it end with an error.', silent.map(({ lab }) => lab.label).join(', '))} />
      ) : (
        <StateBar
          label={t('State')}
          state={t('{0} RUN', running)}
          tone="good"
          line={memory > 0 ? t('{0} GB in use. A sleeping lab wakes by itself.', gigabytes(memory)) : t('A sleeping lab wakes by itself and keeps its data.')}
        >
          <span className="text-ink-muted">{t('For')}</span>
          <Segmented
            label={t('Who uses this Evenbeam')}
            value={all('always') ? 'always' : all('needed') ? 'needed' : 'mixed'}
            options={[
              { value: 'needed', label: <span title={t('Labs sleep when you do not use them.')}>{t('Just me')}</span> },
              { value: 'always', label: <span title={t('Labs stay on, so nobody waits for the first answer.')}>{t('A team')}</span> },
            ]}
            onChange={(mode) => mode !== 'mixed' && put({ modes: Object.fromEntries(movable.map(({ state }) => [state.name, mode])) })}
          />
          <span className="text-ink-muted">{t('Sleep after')}</span>
          <Segmented
            label={t('Sleep after')}
            value={String(report.sleep_after_min)}
            options={[...new Set([5, 15, 60, report.sleep_after_min])].sort((a, b) => a - b).map((minutes) => ({ value: String(minutes), label: minutes === 60 ? t('1 hour') : t('{0} min', minutes) }))}
            onChange={(minutes) => put({ sleep_after_min: Number(minutes) })}
          />
        </StateBar>
      )}
        <Card className="overflow-hidden">
          <Table aria-label={t('Labs')}>
            <thead>
              <tr>
                <Th>{t('Lab')}</Th>
                <Th>{t('Now')}</Th>
                <Th>{t('Memory')}</Th>
                <Th>{t('Runs')}</Th>
                <Th>{t('Needed by')}</Th>
                <Th>
                  <span className="sr-only">{t('Actions')}</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {labs.map(({ lab, state }) => (
                <tr key={state.name}>
                  <Td className="min-w-48">
                    <span className="block font-semibold text-strong">{lab.label}</span>
                    <span className="block text-xs text-ink-muted">{lab.what}</span>
                  </Td>
                  <Td>
                    <PowerChip state={state} healthy={status?.labs?.find((item) => item.name === state.name)?.healthy} />
                  </Td>
                  <Td className="font-mono text-xs whitespace-nowrap">{state.running && state.memory_mb ? t('{0} GB', gigabytes(state.memory_mb)) : '–'}</Td>
                  <Td>
                    {!state.installed ? (
                      <Mono className="text-xs text-ink-muted">{`--profile lab-${state.name}`}</Mono>
                    ) : (
                      <select
                        aria-label={t('When the {0} lab runs', lab.label)}
                        value={state.mode}
                        disabled={save.isPending}
                        onChange={(event) => put({ modes: { [state.name]: event.target.value as LabMode } })}
                        className="h-9 rounded-lg border border-line-strong bg-canvas px-2 text-[13px] text-ink"
                      >
                        {MODES.filter((mode) => state.switchable || mode.value !== 'needed' || state.mode === 'needed').map((mode) => (
                          <option key={mode.value} value={mode.value}>
                            {mode.label}
                          </option>
                        ))}
                      </select>
                    )}
                  </Td>
                  <Td className="text-xs">{state.needed_by?.length ? state.needed_by.join(', ') : <span className="text-ink-muted">{t('no live version')}</span>}</Td>
                  <Td>
                    {state.installed && state.mode !== 'off' && (
                      <Link to={lab.to} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, BUTTON_VARIANTS.secondary)} aria-label={t('Open the {0} lab', lab.label)}>
                        {t('Open')}
                      </Link>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
    </>
  );
}

function PowerChip({ state, healthy }: { state: LabPower; healthy: boolean | undefined }) {
  if (!state.installed) return <StateChip tone="none">{t('NOT INSTALLED')}</StateChip>;
  if (state.mode === 'off') return <StateChip tone="none">{t('OFF')}</StateChip>;
  if (state.running && healthy !== false) return <StateChip tone="good">{t('RUNS')}</StateChip>;
  if (state.mode === 'needed') return <StateChip tone="none">{t('SLEEPS')}</StateChip>;
  return <StateChip tone="bad">{t('NO ANSWER')}</StateChip>;
}
