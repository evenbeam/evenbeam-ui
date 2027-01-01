import { useSystemStatus } from '../api/queries';
import { StatusDot } from '../components/ui';
import { t } from '../i18n';

/** The egress mode of the gateway in the top bar; the title tells the queue. */
export function SystemStatusBadge() {
  const { data } = useSystemStatus();
  if (!data) return null;
  const { gateway, runs, executor } = data;
  const title = `Executor: ${executor}. Gateway providers: ${gateway.providers.join(', ') || 'none'}. Runs: ${runs.running} running · ${runs.waiting} waiting.`;
  return (
    <span title={title} className="whitespace-nowrap">
      <StatusDot tone={gateway.reachable ? 'up' : 'down'}>{gateway.reachable ? <span className="sr-only min-[1600px]:not-sr-only">{gateway.egress_mode}</span> : t('gateway unreachable')}</StatusDot>
    </span>
  );
}
