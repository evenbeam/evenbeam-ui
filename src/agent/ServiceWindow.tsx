import { useSaveGateSettings } from '../api/queries';
import { useCheckServices } from '../api/suites';
import type { Agent, GateSettings, GateSettingsView } from '../api/types';
import { useAccess } from '../auth/session';
import { Modal, SelectField, useToast } from '../components/ui';
import { t } from '../i18n';
import { LowEnd } from '../judge/LowEnd';
import { CheckServicesCard } from './CheckServicesCard';

/** An own program that checks the answers: which one the agent uses, and all of the project. */
export function ServiceWindow({ agent, view, onClose }: { agent: Agent; view: GateSettingsView | undefined; onClose: () => void }) {
  const services = useCheckServices(agent.project).data ?? [];
  const save = useSaveGateSettings(agent.project, agent.slug);
  const canEdit = useAccess()?.canIn('agent.update', agent.team ?? null, agent.project) ?? false;
  const toast = useToast();
  const service = view?.settings.service ?? view?.suite_service;
  const put = (change: Partial<GateSettings>) =>
    view && save.mutate({ ...view.settings, ...change }, { onSuccess: () => toast(t('Gate settings saved. The next gate uses them.'), 'success'), onError: (error) => toast(error.message, 'error') });
  const names = [...new Set([...services.map((item) => item.name), ...(service ? [service.name] : [])])];
  return (
    <Modal size="md" title={t('Own check service')} note={t('Your program gets the question, the answer and the expected answer, and says good or bad. No answer means ERROR, never PASS.')} onClose={onClose}>
      <div className="flex flex-col gap-4">
        {view && names.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              label={t('{0} uses', agent.slug)}
              value={service?.name ?? ''}
              disabled={!canEdit || save.isPending}
              onChange={(event) => put({ service: event.target.value ? { name: event.target.value, min_ci_lower: service?.min_ci_lower ?? 0.7 } : null })}
            >
              <option value="">{t('none')}</option>
              {names.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </SelectField>
            {service && <LowEnd value={service.min_ci_lower} disabled={!canEdit || save.isPending} onChange={(min_ci_lower) => put({ service: { name: service.name, min_ci_lower } })} />}
          </div>
        )}
        <CheckServicesCard project={agent.project} team={agent.team ?? null} />
      </div>
    </Modal>
  );
}
