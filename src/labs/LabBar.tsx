import type { ReactNode } from 'react';
import { StateBar, type StateTone } from '../components/ui';
import { useProjects } from '../api/queries';
import { useAccess } from '../auth/session';
import { t } from '../i18n';
import { useCanWrite } from '../projects/ProjectContext';

export interface LabState {
  text: string;
  tone: StateTone;
  line: ReactNode;
}

interface LabBarProps {
  busy: boolean;
  /** Why it cannot run yet. */
  missing?: string | null;
  /** What the last run gave. */
  result?: LabState | null;
  ready: string;
  children: ReactNode;
}

/** The state line of a lab: ready, incomplete, running or the result, with its Run buttons. */
export function LabBar({ busy, missing, result, ready, children }: LabBarProps) {
  const canUse = useCanWrite('lab.use');
  const projects = useProjects();
  const known = useAccess() !== null && projects.data !== undefined;
  const closed = known && !canUse;
  const state: LabState = closed
    ? { text: t('READ ONLY'), tone: 'none', line: t('Your role in this project cannot run a lab. Ask a lead of the project.') }
    : busy
    ? { text: t('RUNNING'), tone: 'wait', line: '' }
    : missing
      ? { text: t('INCOMPLETE'), tone: 'wait', line: missing }
      : (result ?? { text: t('READY'), tone: 'none', line: ready });
  return (
    <StateBar label={t('State')} state={state.text} tone={state.tone} line={state.line}>
      {closed ? null : children}
    </StateBar>
  );
}
