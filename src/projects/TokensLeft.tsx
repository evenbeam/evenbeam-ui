import { Gauge, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router';
import { useProjectQuota } from '../api/queries';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { Spend } from '../spend/Spend';
import { useSelectedProject } from './ProjectContext';

/**
 * The tokens used today and the percentage that is left, wherever a model is
 * about to work. A wide top bar (`everywhere`) shows the selected project
 * already, so there a page shows only another project.
 */
export function TokensLeft({ project, everywhere = false, className }: { project: string | null | undefined; everywhere?: boolean; className?: string }) {
  const selected = useSelectedProject();
  const quota = useProjectQuota(project ?? '', true);
  if (!project || !quota.data) return null;
  const spend = new Spend(quota.data);
  const { percent, tone } = spend;
  const Icon = tone === 'lower' || tone === 'empty' ? TriangleAlert : Gauge;
  return (
    <Link
      to={`/projects?project=${encodeURIComponent(project)}`}
      title={spend.detail}
      className={cn('inline-flex min-h-9 shrink-0 flex-col justify-center gap-1 pr-1 text-xs whitespace-nowrap transition-colors hover:text-link', Spend.INK[tone], !everywhere && project === selected && 'min-[1440px]:hidden', className)}
    >
      <span className="flex items-center gap-1.5">
        <Icon aria-hidden className="size-4 shrink-0" /> {percent === 0 ? t('No tokens left today') : percent === null ? t('{0} tokens used', spend.used.toLocaleString()) : t('{0} tokens', spend.used.toLocaleString())}
        {percent !== 0 && <span className={percent === null ? 'text-ink-muted' : undefined}>{percent === null ? t('· no limit') : t('· {0}% left', percent)}</span>}
      </span>
      {percent !== null && (
        <span aria-hidden className="block h-1 w-full overflow-hidden rounded bg-track">
          <span className={cn('block h-full rounded transition-[width] duration-500', Spend.BAR[tone])} style={{ width: `${percent}%` }} />
        </span>
      )}
    </Link>
  );
}
