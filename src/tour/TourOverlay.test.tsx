import { fireEvent, screen, waitFor } from '@testing-library/react';
import { queryClient } from '../app/queryClient';
import { AppShell } from '../layout/AppShell';
import { FleetPage } from '../pages/FleetPage';
import { projectSelection } from '../projects/selection';
import { ME } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';

const routes = [
  {
    element: <AppShell />,
    children: [
      { path: '/fleet', element: <FleetPage /> },
      { path: '/agents', element: <p>the agents page</p> },
    ],
  },
];
const stub = (seen: boolean) =>
  new FetchStub()
    .on('GET', '/api/v1/me', 200, { ...ME, tour_seen: seen })
    .on('POST', '/api/v1/me/tour-seen', 204)
    .on('GET', '/api/v1/agents', 200, [])
    .on('GET', '/api/v1/fleet', 200, [])
    .on('GET', '/api/v1/gates', 200, []);

describe('TourOverlay', () => {
  beforeEach(() => {
    // jsdom has no layout: every element counts as visible.
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
  });
  afterEach(() => vi.restoreAllMocks());

  it('goes from menu to menu for a new user', async () => {
    const api = stub(false);
    api.install();
    renderRoutes(routes, '/fleet');
    expect(await screen.findByRole('dialog', { name: 'Menu' })).toBeInTheDocument();
    expect(api.requests.some((request) => request.url.endsWith('/me/tour-seen'))).toBe(true);
    const order = ['Agents', 'Data', 'Build', 'Gates', 'Fleet'];
    for (const title of order) {
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
      expect(await screen.findByRole('dialog', { name: title })).toBeInTheDocument();
    }
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('stays open when the page chooses the first project of a new user', async () => {
    window.localStorage.clear();
    queryClient.clear();
    projectSelection.current = null;
    const api = stub(false);
    api.install();
    renderRoutes(routes, '/fleet', queryClient);
    await screen.findByRole('dialog', { name: 'Menu' });
    await waitFor(() => expect(projectSelection.current).not.toBeNull());
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(screen.getByRole('dialog', { name: 'Menu' })).toBeInTheDocument();
    expect(api.requests.filter((request) => request.url.endsWith('/api/v1/me')).length).toBe(1);
  });

  it('does not open again, but the help shows it', async () => {
    stub(true).install();
    renderRoutes(routes, '/fleet');
    await screen.findByRole('heading', { level: 1, name: 'Fleet' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Account/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Help' }));
    fireEvent.click(screen.getByRole('button', { name: 'Show the menus again' }));
    expect(await screen.findByRole('dialog', { name: 'Menu' })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
