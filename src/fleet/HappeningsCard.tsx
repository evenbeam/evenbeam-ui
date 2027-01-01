import { Link } from 'react-router';
import { useProjectActivity, useRecentGates } from '../api/queries';
import { useAccess } from '../auth/session';
import { Card, EmptyState, Spinner } from '../components/ui';
import { t } from '../i18n';
import { formatAgo } from '../lib/format';
import { Happening } from './Happening';

const SHOWN = 5;

/** The last work in the project, one sentence each (canvas: Fleet). */
export function HappeningsCard({ project }: { project: string }) {
  const activity = useProjectActivity(project);
  const gates = useRecentGates(200).data ?? [];
  const audit = useAccess()?.canAdmin('audit.read') ?? false;
  const shown = Happening.of(activity.data ?? [], gates).slice(0, SHOWN);
  if (activity.error) return null;
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-[18px] py-[15px]">
        <h2 className="text-sm font-semibold text-strong">{t('What happened')}</h2>
        <Link to={audit ? '/audit' : `/projects?project=${encodeURIComponent(project)}`} className="text-[13px] text-ink-muted hover:text-link">
          {audit ? t('Audit log') : t('See all')}
        </Link>
      </div>
      {activity.isPending ? (
        <Spinner />
      ) : shown.length === 0 ? (
        <EmptyState title={t('Nothing happened yet.')} />
      ) : (
        <ul>
          {shown.map((happening) => (
            <li key={happening.entry.id} className="flex items-baseline gap-3 border-t border-line px-[18px] py-2.5 text-[13px] text-ink-soft">
              <time dateTime={happening.entry.at} className="shrink-0 text-xs text-ink-muted">
                {formatAgo(happening.entry.at)}
              </time>
              <span className="min-w-0">
                {happening.parts.map((part, index) => (part.strong ? <b key={index} className="font-semibold text-strong">{part.text}</b> : part.text))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
