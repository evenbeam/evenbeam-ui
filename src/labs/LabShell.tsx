import { Lock, Workflow } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useProjects } from '../api/queries';
import { useAccess } from '../auth/session';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, InfoBox, PageHeader } from '../components/ui';
import { t } from '../i18n';
import { Page } from '../layout/AppShell';
import { LabTabs } from '../layout/AreaTabs';
import { cn } from '../lib/utils';
import { useCanWrite } from '../projects/ProjectContext';
import type { LabApi } from './labApi';

export interface LabInfo {
  title: string;
  /** The question that the lab answers. */
  description: string;
  /** The Studio node type that runs this lab in a workflow. */
  node: string;
  /** The name of the lab in the tabs. */
  standalone: string;
  api: LabApi;
}

interface LabShellProps {
  info: LabInfo;
  /** What is missing before the lab can run. */
  missing?: string | null;
  /** The run button, with the tokens it needs. */
  actions?: ReactNode;
  children: ReactNode;
}

/** The frame of every lab page: the labs as tabs, the question, and one run button (canvas: Labs). */
export function LabShell({ info, missing, actions, children }: LabShellProps) {
  const canUse = useCanWrite('lab.use');
  const projects = useProjects();
  const closed = useAccess() !== null && projects.data !== undefined && !canUse;
  return (
    <Page>
      <LabTabs lab={info.standalone} />
      <PageHeader
        title={info.title}
        description={info.description}
        actions={
          <>
            <Link to={`/studio?add=${info.node}`} className={cn(BUTTON_BASE, BUTTON_SIZES.md, BUTTON_VARIANTS.secondary)}>
              <Workflow aria-hidden className="size-4" /> {t('Open as Studio node')}
            </Link>
            {!closed && missing && <span className="text-xs text-ink-muted">{missing}</span>}
            {!closed && actions}
          </>
        }
      />
      {closed && <InfoBox Icon={Lock}>{t('Your role in this project cannot run a lab. Ask a lead of the project.')}</InfoBox>}
      {children}
    </Page>
  );
}

/** The setup at the left, the result at the right. `wide`: which side needs more room. */
export function LabSides({ wide, left, right }: { wide: 'left' | 'right'; left: ReactNode; right: ReactNode }) {
  return (
    <div className={cn('grid items-start gap-3.5', wide === 'left' ? 'lg:grid-cols-[3fr_2fr]' : 'lg:grid-cols-[2fr_3fr]')}>
      <div className="flex min-w-0 flex-col gap-3.5">{left}</div>
      <div className="flex min-w-0 flex-col gap-3.5">{right}</div>
    </div>
  );
}
