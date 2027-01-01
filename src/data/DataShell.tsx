import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '../components/ui';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { DataTabs } from '../layout/AreaTabs';
import { useSelectedProject } from '../projects/ProjectContext';

interface DataShellProps {
  title: string;
  /** What the page is for, or the state of the thing on it. */
  line?: ReactNode;
  /** The page that this one belongs to. Without it the page is a list. */
  back?: { to: string; label: string };
  actions?: ReactNode;
  children: ReactNode;
}

/** The frame of every data page: the tabs of the area, the way back, the title and its actions. */
export function DataShell({ title, line, back, actions, children }: DataShellProps) {
  const project = useSelectedProject();
  return (
    <Page>
      <DataTabs />
      <div className="flex flex-col gap-1">
        {back && (
          <Link to={back.to} className="flex items-center gap-1.5 self-start py-1 text-[13px] text-link hover:underline">
            <ArrowLeft aria-hidden className="size-3.5" /> {back.label}
          </Link>
        )}
        <PageHeader crumb={back ? undefined : `${project ?? t('All projects')} / ${t('Data')}`} title={title} description={line} actions={actions} />
      </div>
      {children}
    </Page>
  );
}
