import { Workflow } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, PageHeader } from '../components/ui';
import { Page } from '../layout/AppShell';
import { LabTabs } from '../layout/AreaTabs';
import { cn } from '../lib/utils';
import { useSelectedProject } from '../projects/ProjectContext';
import type { LabApi } from './labApi';
import { t } from '../i18n';

export interface LabInfo {
  title: string;
  description: string;
  /** The Studio node type that runs this lab in a workflow. */
  node: string;
  /** The name of the lab in the tabs. */
  standalone: string;
  api: LabApi;
}

/** The frame of every lab page: the labs as tabs, its API and its node (canvas: Labs). */
export function LabShell({ info, children }: { info: LabInfo; children: ReactNode }) {
  const project = useSelectedProject();
  return (
    <Page>
      <PageHeader
        crumb={`${project ?? t('All projects')} / ${t('Labs')}`}
        title={info.title}
        description={info.description}
        actions={
          <>
            <Link to={`/studio?add=${info.node}`} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, BUTTON_VARIANTS.secondary)}>
              <Workflow aria-hidden className="size-4" /> {t('Open as Studio node')}
            </Link>
          </>
        }
      />
      <LabTabs lab={info.standalone} />
      {children}
    </Page>
  );
}
