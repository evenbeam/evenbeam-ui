import { useState, type FormEvent } from 'react';
import { useSaveGateSettings, useSuite, useSuites } from '../api/queries';
import type { Agent, GateSettingsView } from '../api/types';
import { metricLabel } from '../components/release';
import { Button, ErrorState, Modal, SelectField, TextField, useToast, WindowFoot } from '../components/ui';
import { t } from '../i18n';

const RATES = ['json_valid', 'schema_valid', 'enum_valid', 'match', 'determinism', 'security_recall', 'finding_precision'] as const;

/** The checks of the gates of an agent, and limits that are stricter than those of the suite. */
export function LimitsWindow({ agent, view, onClose }: { agent: Agent; view: GateSettingsView | undefined; onClose: () => void }) {
  const toast = useToast();
  const save = useSaveGateSettings(agent.project, agent.slug);
  const suites = useSuites(agent.project).data ?? [];
  const settings = view?.settings;
  const [suite, setSuite] = useState(settings?.suite || view?.suite.split('@')[0] || '');
  const [rates, setRates] = useState<Record<string, string>>(Object.fromEntries(Object.entries(settings?.rates ?? {}).map(([name, value]) => [name, String(value)])));
  const [p95, setP95] = useState(settings?.p95_max_s ? String(settings.p95_max_s) : '');
  const checks = useSuite(suite || null, agent.project).data?.suite.checks;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const chosen = Object.fromEntries(
      Object.entries(rates)
        .filter(([, value]) => value.trim() !== '')
        .map(([name, value]) => [name, Number(value)]),
    );
    save.mutate(
      { ...settings, suite, rates: chosen, p95_max_s: p95.trim() ? Number(p95) : null },
      {
        onSuccess: () => {
          toast(t('Gate settings saved. The next gate uses them.'), 'success');
          onClose();
        },
      },
    );
  };
  return (
    <Modal size="md" title={t('Suite and limits')} note={t('A limit of the agent can only be stricter than the suite.')} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <SelectField
          label={t('Agent suite')}
          value={suite}
          onChange={(event) => {
            setSuite(event.target.value);
            setRates({});
            setP95('');
          }}
        >
          <option value="">{t('(choose a suite)')}</option>
          {suites.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </SelectField>
        {checks && (
          <div className="grid gap-4 sm:grid-cols-2">
            {RATES.filter((name) => checks[name]).map((name) => (
              <TextField
                key={name}
                label={t('{0}, at least', metricLabel(name))}
                type="number"
                step="0.01"
                min={checks[name]!.min_ci_lower}
                max={1}
                placeholder={String(checks[name]!.min_ci_lower)}
                value={rates[name] ?? ''}
                onChange={(event) => setRates((now) => ({ ...now, [name]: event.target.value }))}
                hint={t('Suite: {0}', checks[name]!.min_ci_lower)}
              />
            ))}
            {checks.latency && (
              <TextField
                label={t('Latency p95, at most seconds')}
                type="number"
                step="0.1"
                min={0.1}
                max={checks.latency.p95_max_s}
                placeholder={String(checks.latency.p95_max_s)}
                value={p95}
                onChange={(event) => setP95(event.target.value)}
                hint={t('Suite: {0} s', checks.latency.p95_max_s)}
              />
            )}
          </div>
        )}
        {save.error && <ErrorState error={save.error} />}
        <WindowFoot onCancel={onClose}>
          <Button type="submit" variant="primary" busy={save.isPending} disabled={!suite}>
            {t('Save')}
          </Button>
        </WindowFoot>
      </form>
    </Modal>
  );
}
