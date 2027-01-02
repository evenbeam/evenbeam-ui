import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import type { Me, Project } from '../api/types';
import { AppShell } from '../layout/AppShell';
import { ProjectsPage } from '../pages/ProjectsPage';
import { TeamsPage } from '../pages/TeamsPage';
import { ME, PROJECTS } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';
import { ProjectSelection } from './selection';

const STATUS = { executor: 'inline', gateway: { reachable: true, egress_mode: 'local-only', providers: [] }, runs: { waiting: 0, running: 0 } };
const PERSONAL: Project = { ...PROJECTS[0], slug: 'lead-personal', name: 'lead (personal)', kind: 'personal', team: null, owner: 'lead' };
const WRITER: Me = { ...ME, permissions: { support: [...ME.permissions.support, 'project.write', 'agent.update'] } };

const routes = [
  {
    element: <AppShell />,
    children: [
      { path: '/projects', element: <ProjectsPage /> },
      { path: '/teams', element: <TeamsPage /> },
    ],
  },
];

function stub(me: Me = WRITER): FetchStub {
  return new FetchStub()
    .on('GET', '/api/v1/me', 200, me)
    .on('GET', '/api/v1/system/status', 200, STATUS)
    .on('GET', '/api/v1/projects', 200, [PERSONAL, ...PROJECTS])
    .on('GET', '/api/v1/teams', 200, [{ slug: 'support', name: 'Support', members: { lead: 'lead' } }]);
}

describe('project selection', () => {
  const selection = new ProjectSelection();

  it('adds the project to a write and keeps its method and body', async () => {
    selection.current = 'support';
    const request = new Request('http://studio/api/v1/assets/3/rows', { method: 'POST', body: '{"rows":[]}', headers: { 'Content-Type': 'application/json' } });

    const scoped = await selection.scope(request);

    expect(scoped.method).toBe('POST');
    expect(new URL(scoped.url).searchParams.get('project')).toBe('support');
    expect(await scoped.text()).toBe('{"rows":[]}');
  });

  it('leaves a request that names a project, other paths and "All projects"', async () => {
    selection.current = 'support';
    const named = new Request('http://studio/api/v1/agents?project=ops');
    const other = new Request('http://studio/api/v1/teams');
    expect(await selection.scope(named)).toBe(named);
    expect(await selection.scope(other)).toBe(other);
    selection.current = ProjectSelection.ALL;
    const all = new Request('http://studio/api/v1/agents');
    expect(await selection.scope(all)).toBe(all);
  });
});

describe('project frame', () => {
  it('opens the personal project and puts it in the URL; the picker changes it', async () => {
    stub().install();
    const { router } = renderRoutes(routes, '/projects');

    const picker = await screen.findByRole('button', { name: 'Project: lead (personal)' });
    expect(new URLSearchParams(router.state.location.search).get('project')).toBe('lead-personal');
    await userEvent.click(picker);
    await userEvent.click(within(screen.getByRole('listbox', { name: 'Projects' })).getByRole('option', { name: /Support/ }));

    expect(await screen.findByRole('button', { name: 'Project: Support' })).toBeInTheDocument();
    expect(new URLSearchParams(router.state.location.search).get('project')).toBe('support');
    expect(window.localStorage.getItem('evenbeam.project.lead')).toBe('support');
  });

  it('a page that loads while the project is put in the URL still opens', async () => {
    stub().install();
    let load: () => void = () => undefined;
    const loaded = new Promise<void>((resolve) => (load = resolve));
    const slow = { path: '/slow', lazy: async () => (await loaded, { Component: () => <h1>Slow page</h1> }) };
    const { router } = renderRoutes([{ ...routes[0], children: [...routes[0].children, slow] }], '/projects');

    void router.navigate('/slow');
    // The project list comes while the page loads.
    expect(await screen.findByRole('heading', { name: 'Projects' })).toBeInTheDocument();
    load();

    expect(await screen.findByRole('heading', { name: 'Slow page' })).toBeInTheDocument();
    await vi.waitFor(() => expect(router.state.location.search).toBe('?project=lead-personal'));
    expect(router.state.location.pathname).toBe('/slow');
  });

  it('the first page mounts once, so it keeps what the user typed', async () => {
    window.localStorage.clear();
    stub().install();
    // The project list comes after the user is known.
    const answer = globalThis.fetch;
    vi.stubGlobal('fetch', async (...args: Parameters<typeof fetch>) => {
      const url = args[0] instanceof Request ? args[0].url : String(args[0]);
      if (url.includes('/api/v1/projects')) await new Promise((resolve) => setTimeout(resolve, 100));
      return answer(...args);
    });
    let mounts = 0;
    const Form = () => {
      useEffect(() => void (mounts += 1), []);
      return <input aria-label="Username" />;
    };
    renderRoutes([{ ...routes[0], children: [{ path: '/form', element: <Form /> }] }], '/form');

    expect(await screen.findByRole('button', { name: 'Project: lead (personal)' })).toBeInTheDocument();
    expect(await screen.findByLabelText('Username')).toBeInTheDocument();
    expect(mounts).toBe(1);
  });

  it('a user without a project sees a page that reads the projects itself', async () => {
    stub().on('GET', '/api/v1/projects', 200, []).install();
    renderRoutes(routes, '/projects');
    // The page can draw its heading again while it loads: look at it after that.
    await screen.findByRole('heading', { name: 'Projects' });
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(screen.getByRole('heading', { name: 'Projects' })).toBeInTheDocument();
  });

  it('a last choice that does not exist any more gives the personal project', async () => {
    window.localStorage.setItem('evenbeam.project.lead', 'gone');
    stub().install();
    const { router } = renderRoutes(routes, '/projects');
    expect(await screen.findByRole('button', { name: 'Project: lead (personal)' })).toBeInTheDocument();
    await vi.waitFor(() => expect(router.state.location.search).toBe('?project=lead-personal'));
    expect(window.localStorage.getItem('evenbeam.project.lead')).toBe('lead-personal');
  });

  it('a link with a project opens that project', async () => {
    stub().install();
    renderRoutes(routes, '/projects?project=support');
    expect(await screen.findByRole('button', { name: 'Project: Support' })).toBeInTheDocument();
  });
});

describe('projects page', () => {
  it('lists projects with counts and creates a team project', async () => {
    const fetch = stub().on('POST', '/api/v1/projects', 201, { ...PROJECTS[0], slug: 'docs-rag', name: 'Docs RAG' });
    fetch.install();
    const { router } = renderRoutes(routes, '/projects?new=1');

    await userEvent.type(await screen.findByLabelText('Name'), 'Docs RAG');
    // The address follows the name.
    expect(screen.getByLabelText('Address')).toHaveValue('docs-rag');
    await userEvent.selectOptions(screen.getByLabelText('Team'), 'support');
    await userEvent.click(screen.getByRole('button', { name: 'Create the project' }));

    expect(await screen.findByText('Project Docs RAG created.')).toBeInTheDocument();
    const post = fetch.requests.find((request) => request.method === 'POST')!;
    expect(await post.clone().json()).toMatchObject({ slug: 'docs-rag', name: 'Docs RAG', team: 'support' });
    await vi.waitFor(() => expect(router.state.location.search).toBe('?project=docs-rag'));
    await vi.waitFor(() => expect(screen.queryByRole('button', { name: 'Create the project' })).not.toBeInTheDocument());
  });
});

describe('teams page', () => {
  it('marks a team without a lead', async () => {
    stub({ ...ME, is_admin: true, admin_permissions: ['team.create'] })
      .on('GET', '/api/v1/teams', 200, [
        { slug: 'support', name: 'Support', members: { lead: 'lead' } },
        { slug: 'ops', name: 'Ops', members: { olga: 'engineer' } },
      ])
      .install();
    renderRoutes(routes, '/teams');

    const list = await screen.findByRole('combobox', { name: 'Team' });
    expect(screen.queryByText(/Nobody of the team can approve/)).not.toBeInTheDocument();
    await userEvent.selectOptions(list, screen.getByRole('option', { name: 'Ops, no lead' }));
    expect(screen.getByText(/Nobody of the team can approve/)).toBeInTheDocument();
  });
});
