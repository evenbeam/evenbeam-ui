import { useSecurityAlerts } from '../api/accounts';
import type { SecurityAlert } from '../api/types';
import { Button, Card, CardHeader, ErrorState, Mono } from '../components/ui';
import { t } from '../i18n';
import { formatAgo } from '../lib/format';

const KINDS: Record<SecurityAlert['kind'], string> = {
  burst: t('Many failed tries in one hour'),
  egress: t('Data can leave to a new place'),
  rights: t('The rights of an account changed'),
  keeping: t('The days that data stays changed'),
  file: t('A file was refused'),
};

/** What to look at, from the audit log of the last seven days. */
export function SecurityAlerts({ onShow }: { onShow: (action: string) => void }) {
  const alerts = useSecurityAlerts();
  const found = alerts.data ?? [];
  if (alerts.error) return <ErrorState error={alerts.error} />;
  if (found.length === 0) return null;
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('Look at these')} note={t('last 7 days')} />
      <ul aria-label={t('Look at these')} className="max-h-64 divide-y divide-line overflow-y-auto border-t border-line">
        {found.map((alert) => (
          <li key={`${alert.action}/${alert.at}/${alert.target}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-[18px] py-2.5 text-sm text-ink-soft">
            <span className="font-semibold text-strong">{KINDS[alert.kind]}</span>
            {alert.kind === 'burst' ? <span>{t('{0} times', alert.count ?? 1)}</span> : <Mono className="break-all">{alert.target}</Mono>}
            <span className="text-ink-muted">
              {alert.kind !== 'burst' && `${alert.actor ?? t('system')} · `}
              {formatAgo(alert.at)}
            </span>
            <span className="flex-1" />
            <Button size="sm" variant="ghost" aria-label={t('Show {0} in the log', alert.action)} onClick={() => onShow(alert.action)}>
              {t('Show in the log')}
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
