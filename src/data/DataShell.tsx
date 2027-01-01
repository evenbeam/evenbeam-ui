import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '../components/ui';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { DataTabs } from '../layout/AreaTabs';

interface DataShellProps {
  title: string;
  /** The state of the thing on the page. */
  line?: ReactNode;
  /** The pages that this one belongs to, the list first. Without them the page is a list. */
  back?: { to: string; label: string } | { to: string; label: string }[];
  /** The name of this page at the end of the path; without it, the title. */
  here?: string;
  actions?: ReactNode;
  children: ReactNode;
}

/** The frame of every data page: the tabs of the area, the path back, the title and its actions. */
export function DataShell({ title, line, back, here = title, actions, children }: DataShellProps) {
  const path = back ? [back].flat() : [];
  return (
    <Page>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <DataTabs />
        {path.length > 0 && (
          <nav aria-label={t('Path')} className="text-[13px] text-ink-muted">
            {path.map((item) => (
              <span key={item.to}>
                <Link to={item.to} className="hover:text-ink">
                  {item.label}
                </Link>
                {' / '}
              </span>
            ))}
            <span className="text-ink">{here}</span>
          </nav>
        )}
      </div>
      <PageHeader title={title} description={line} actions={actions} />
      {children}
    </Page>
  );
}
