import { Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { useCreateProject, useProjects, useTeams } from '../api/queries';
import { useAccess } from '../auth/session';
import { Button, Card, EmptyState, ErrorState, Modal, PageHeader, SelectField, Spinner, TextField, useToast, WindowFoot } from '../components/ui';
import { Page } from '../layout/AppShell';
import { useProjectChoice } from '../projects/ProjectContext';
import { ProjectSelection } from '../projects/selection';
import { ProjectTable } from '../projects/ProjectTable';
import { t } from '../i18n';

const SLUG = '[a-z0-9][a-z0-9\\-]*';

/** Personal projects of the user and the projects of the user's teams, one line each (canvas: Teams, Projects). */
export function ProjectsPage() {
  const { selected, select } = useProjectChoice();
  const projects = useProjects();

  return (
    <Page>
      <PageHeader
        title={t('Projects')}
        actions={
          <NewProject />
        }
      />
      {projects.error ? (
        <ErrorState error={projects.error} />
      ) : projects.isPending ? (
        <Spinner />
      ) : projects.data.length === 0 ? (
        <Card>
          <EmptyState title={t('No projects.')} />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ProjectTable label={t('Projects')} projects={projects.data.filter((project) => !project.archived)} chosen={selected} onChoose={select} />
        </Card>
      )}
    </Page>
  );
}

/** A personal project, or a project of a team where the user may write. */
function NewProject() {
  const [params, setParams] = useSearchParams();
  const access = useAccess();
  const teams = useTeams();
  const create = useCreateProject();
  const toast = useToast();
  const shown = params.get('new') === '1';
  // The address follows the name until somebody writes one.
  const [address, setAddress] = useState<string | null>(null);
  const [name, setName] = useState('');
  const slug = address ?? slugOf(name);
  const [description, setDescription] = useState('');
  const [team, setTeam] = useState(params.get('team') ?? '');
  const teamChoices = (teams.data ?? []).filter((item) => access?.can('project.write', item.slug));

  /** Opens or closes the window. `project` also selects the new project: two changes of the URL in one step lose the first. */
  const show = (on: boolean, project?: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete('team');
        if (on) next.set('new', '1');
        else next.delete('new');
        if (project) next.set(ProjectSelection.PARAM, project);
        return next;
      },
      { replace: true },
    );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate(
      { slug, name, description, team: team || null },
      {
        onSuccess: (project) => {
          toast(t('Project {0} created.', project.name), 'success');
          show(false, project.slug);
          setAddress(null);
          setName('');
          setDescription('');
        },
        onError: (error) => toast(error.message, 'error'),
      },
    );
  };

  return (
    <div>
      <Button variant="primary" onClick={() => show(true)}>
        <Plus aria-hidden className="size-4" /> {t('New project')}
      </Button>
      {shown && (
        <Modal size="md" title={t('New project')} onClose={() => show(false)}>
          <form onSubmit={submit} className="flex flex-col gap-4">
            <TextField label={t('Name')} required value={name} onChange={(event) => setName(event.target.value)} />
            <TextField label={t('Address')} required pattern={SLUG} value={slug} onChange={(event) => setAddress(event.target.value)} hint={t('It is in every link and does not change later.')} />
            <SelectField label={t('Team')} value={team} onChange={(event) => setTeam(event.target.value)}>
              <option value="">{t('Only me')}</option>
              {teamChoices.map((item) => (
                <option key={item.slug} value={item.slug}>
                  {t('{0}, {1} people', item.name, Object.keys(item.members).length)}
                </option>
              ))}
            </SelectField>
            <TextField label={t('What is it for? (optional)')} value={description} onChange={(event) => setDescription(event.target.value)} />
            <WindowFoot onCancel={() => show(false)}>
              <Button type="submit" variant="primary" busy={create.isPending}>
                {t('Create the project')}
              </Button>
            </WindowFoot>
          </form>
        </Modal>
      )}
    </div>
  );
}

/** "Refund assistant EU" is refund-assistant-eu. */
function slugOf(name: string): string {
  return name
    .toLowerCase()
    .replaceAll('ı', 'i')
    .normalize('NFD')
    .replaceAll(/[\u0300-\u036f]/g, '')
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-|-$/g, '');
}
