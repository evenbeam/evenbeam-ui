import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Me, Project } from '../api/types';
import { usePageTitle } from '../lib/usePageTitle';
import { ME, PROJECTS } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';
import { AppShell } from './AppShell';

const CLOSED: Project = { ...PROJECTS[0], slug: 'billing', name: 'Billing', member: false, role: null, ask: ['lena'] };
const STATUS = { executor: 'inline', gateway: { reachable: true, egress_mode: 'local-only', providers: [] }, runs: { waiting: 0, running: 0 } };

function Agents() {
  usePageTitle('Agents');
  return <p>the agents</p>;
}

function open(me: Me, page: string): void {
  new FetchStub()
    .on('GET', '/api/v1/me', 200, me)
    .on('GET', '/api/v1/system/status', 200, STATUS)
    .on('GET', '/api/v1/projects', 200, [...PROJECTS, CLOSED])
    .install();
  const children = [
    { path: '/agents', element: <Agents /> },
    { path: '/profile', element: <p>my profile</p> },
  ];
  renderRoutes([{ element: <AppShell />, children }], page);
}

describe('AppShell', () => {
  beforeEach(() => window.localStorage.clear());

  it('names the people to ask in place of a page full of errors', async () => {
    open({ ...ME, personal_project: 'support' }, '/agents?project=billing');
    expect(await screen.findByText('You cannot open the project Billing')).toBeInTheDocument();
    expect(screen.getByText('Ask for access: lena')).toBeInTheDocument();
    expect(screen.queryByText('the agents')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Go to my project' }));
    expect(await screen.findByText('the agents')).toBeInTheDocument();
  });

  it('keeps the pages that need no project', async () => {
    open(ME, '/profile?project=billing');
    expect(await screen.findByText('my profile')).toBeInTheDocument();
  });

  it('opens every project for an auditor', async () => {
    open({ ...ME, is_auditor: true }, '/agents?project=billing');
    expect(await screen.findByText('the agents')).toBeInTheDocument();
  });

  it('gives the browser tab the name of the page', async () => {
    open(ME, '/agents?project=support');
    await waitFor(() => expect(document.title).toBe('Agents · Evenbeam'));
  });
});
