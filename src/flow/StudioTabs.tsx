import { Link, useLocation } from 'react-router';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { StudioStart } from '../studio/StudioStart';

/** The two boards of the Studio: the agent itself, and tests built from nodes.
 * ``version`` is the agent version of the page ("project/slug@v3"): the test
 * board starts from it, one time, and the flow page shows it. ``run`` is a
 * gate run of that version: the test board opens it. */
export function StudioTabs({ version, run }: { version?: string | null; run?: string | null }) {
  const { pathname } = useLocation();
  const flow = pathname.startsWith('/studio/flow');
  const tabs = [
    { label: t('Agent flow'), to: StudioStart.flow(version), active: flow },
    { label: t('Test workflow'), to: run ? `/studio?run=${run}` : StudioStart.address(version), active: !flow },
  ];
  return (
    <nav aria-label={t('Studio pages')} className="flex rounded-[9px] border border-line p-0.5">
      {tabs.map(({ label, to, active }) => (
        <Link key={label} to={to} aria-current={active ? 'page' : undefined} className={cn('flex h-[30px] items-center rounded-[7px] px-3 text-[13px] font-semibold transition-colors', active ? 'bg-track text-strong' : 'text-ink-muted hover:text-ink')}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
