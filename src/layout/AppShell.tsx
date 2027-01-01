import { Navigate, Outlet, useLocation } from 'react-router';
import { useProjects } from '../api/queries';
import { useMe } from '../auth/session';
import { ErrorState, Spinner } from '../components/ui';
import { ProjectContext } from '../projects/ProjectContext';
import { PageOfProject } from '../projects/pageOfProject';
import { ProjectSelection } from '../projects/selection';
import { useProjectFrame } from '../projects/useProjectFrame';
import { Aurora } from './Aurora';
import { DemoNotice } from '../demo/DemoNotice';
import { NoAccess } from './NoAccess';
import { ConfirmPassword } from './ConfirmPassword';
import { PasswordNotice } from './PasswordNotice';
import { TopBar } from './TopBar';
import { TwoStepNotice } from './TwoStepNotice';
import { TourOverlay } from '../tour/TourOverlay';
import { t } from '../i18n';

/** The signed-in frame. Without a session it sends the user to /login. */
export function AppShell() {
  const { data: me, isPending, error } = useMe();
  const location = useLocation();
  const choice = useProjectFrame(me);
  const projects = useProjects();

  if (isPending) return <Spinner label={t('Checking your session')} />;
  if (error) {
    return (
      <div className="p-6">
        <ErrorState error={error} />
      </div>
    );
  }
  if (!me) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;

  const project = projects.data?.find((item) => item.slug === choice.selected);
  const closed = choice.selected !== null && choice.selected !== ProjectSelection.ALL && projects.data !== undefined && (project ? !project.member : !projects.isFetching) && !me.is_admin && !me.is_auditor;
  const free = PageOfProject.isFree(location.pathname);

  return (
    <ProjectContext.Provider value={choice}>
      <div className="relative isolate flex min-h-screen flex-col">
        <Aurora />
        {import.meta.env.VITE_DEMO === '1' && <DemoNotice />}
        <TopBar />
        <PasswordNotice />
        {me.two_step_needed && <TwoStepNotice />}
        <ConfirmPassword />
        <TourOverlay />
        {/* A new project mounts the page again: no data of the last one stays. */}
        <main key={choice.selected ?? ''} className="flex-1">
          {/* The page waits for its project: a page that mounts again loses what the user typed.
              Only for the first list: a page that reads the list itself would close and open without an end. */}
          {choice.selected === null && projects.isPending ? <Spinner /> : closed && !free ? <NoAccess project={project?.name ?? choice.selected!} ask={project?.ask ?? []} /> : <Outlet />}
        </main>
      </div>
    </ProjectContext.Provider>
  );
}

/** Content width and padding of an ordinary page. */
export function Page({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto flex max-w-[2400px] flex-col gap-3.5 px-4 pt-[22px] pb-10 sm:px-6 xl:px-10">{children}</div>;
}
