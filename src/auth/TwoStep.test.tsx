import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppShell } from '../layout/AppShell';
import { ArchivePage } from '../pages/ArchivePage';
import { LoginPage } from '../pages/LoginPage';
import { ProfilePage } from '../pages/ProfilePage';
import { ME } from '../test/fixtures';
import { renderRoutes } from '../test/render';

/** Answers that change: the next one of the list for each request, the last one stays. */
class Server {
  readonly sent: { path: string; body: unknown }[] = [];
  private readonly routes = new Map<string, [number, unknown][]>();

  on(route: string, ...answers: [number, unknown][]): this {
    this.routes.set(route, answers);
    return this;
  }

  install(): void {
    vi.stubGlobal('fetch', async (request: Request) => {
      const path = new URL(request.url).pathname;
      if (request.method !== 'GET') this.sent.push({ path, body: JSON.parse((await request.text()) || 'null') });
      const answers = this.routes.get(`${request.method} ${path}`);
      const [status, body] = (answers && answers.length > 1 ? answers.shift() : answers?.[0]) ?? [404, null];
      return new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
    });
  }

  paths(): string[] {
    return this.sent.map(({ path }) => path);
  }
}

const refusal = (code: string, message: string) => ({ error: { code, message } });
const ADMIN = { ...ME, is_admin: true, admin_permissions: ['platform.admin'] };
const THING = { kind: 'prompt', key: '7', name: 'answer-style', project: 'support', archived_at: '2026-12-20T10:00:00Z', deleted_on: '2027-01-19T10:00:00Z' };
const routes = [
  { path: '/login', element: <LoginPage /> },
  {
    element: <AppShell />,
    children: [
      { path: '/agents', element: <p>agents page</p> },
      { path: '/profile', element: <ProfilePage /> },
      { path: '/archive', element: <ArchivePage /> },
    ],
  },
];

describe('sign-in with a code', () => {
  it('asks for the code after the correct password', async () => {
    const server = new Server().on('GET /api/v1/me', [401, refusal('unauthenticated', 'Sign in')]).on('POST /api/v1/auth/login', [401, refusal('code_needed', 'type the code')], [401, refusal('unauthenticated', 'wrong')], [200, ME]);
    server.install();
    renderRoutes(routes, '/login');
    await userEvent.type(await screen.findByLabelText('Username'), 'lena');
    await userEvent.type(screen.getByLabelText('Password'), 'correct horse battery');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    const code = await screen.findByLabelText(/^Code/);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await userEvent.type(code, '111 111');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('The code is not correct. Type the newest one.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(screen.queryByLabelText(/^Code/)).not.toBeInTheDocument());
    expect(server.sent.map(({ body }) => (body as { code?: string }).code)).toEqual([undefined, '111111', '111111']);
  });
});

describe('two-step sign-in', () => {
  it('asks for the password, shows the picture and then the spare codes', async () => {
    const server = new Server()
      .on('GET /api/v1/me', [200, ME])
      .on('GET /api/v1/projects', [200, []])
      .on('GET /api/v1/teams', [200, []])
      .on('GET /api/v1/me/sessions', [200, []])
      .on('GET /api/v1/me/password-links', [200, []])
      .on('POST /api/v1/me/two-step/start', [403, refusal('confirm_password', 'type your password again')], [200, { secret: 'JBSWY3DP', address: 'otpauth://totp/Evenbeam:lena?secret=JBSWY3DP' }])
      .on('POST /api/v1/me/confirm', [400, refusal('invalid_input', 'the password is wrong')], [204, null])
      .on('POST /api/v1/me/two-step/on', [200, { codes: ['a1b2c3d4e5', 'f6a7b8c9d0'] }]);
    server.install();
    renderRoutes(routes, '/profile');
    await userEvent.click(await screen.findByRole('button', { name: 'Turn on' }));
    await userEvent.click(screen.getByRole('button', { name: 'I have the app' }));
    await userEvent.type(await screen.findByLabelText('Your password'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText(/password is wrong/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByTitle('Picture for the authenticator app')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Code'), '123456');
    await userEvent.click(screen.getAllByRole('button', { name: 'Turn on' }).at(-1)!);
    expect(await screen.findByText('a1b2c3d4e5')).toBeInTheDocument();
    expect(server.paths().filter((path) => path.endsWith('/start'))).toHaveLength(2);
  });

  it('tells an admin whose rights wait', async () => {
    new Server().on('GET /api/v1/me', [200, { ...ME, two_step_needed: true }]).on('GET /api/v1/projects', [200, []]).install();
    renderRoutes(routes, '/agents');
    expect(await screen.findByText(/Your admin rights wait/)).toBeInTheDocument();
  });
});

describe('delete for good', () => {
  const server = () =>
    new Server()
      .on('GET /api/v1/me', [200, ADMIN])
      .on('GET /api/v1/projects', [200, []])
      .on('GET /api/v1/archive', [200, [THING]])
      .on('POST /api/v1/archive/delete', [403, refusal('confirm_password', 'type your password again')], [204, null])
      .on('POST /api/v1/me/confirm', [204, null]);

  it('sends the same request again after the password', async () => {
    const api = server();
    api.install();
    renderRoutes(routes, '/archive');
    await userEvent.click(await screen.findByRole('button', { name: 'More for answer-style' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Delete for good' }));
    await userEvent.click(screen.getAllByRole('button', { name: 'Delete for good' }).at(-1)!);
    await userEvent.type(await screen.findByLabelText('Your password'), 'correct horse battery');
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText('answer-style is gone for good.')).toBeInTheDocument();
    const deletes = api.sent.filter(({ path }) => path.endsWith('/archive/delete'));
    expect(deletes).toHaveLength(2);
    expect(deletes[1].body).toEqual({ kind: 'prompt', key: '7', project: 'support' });
  });

  it('does nothing when the person closes the window', async () => {
    const api = server();
    api.install();
    renderRoutes(routes, '/archive');
    await userEvent.click(await screen.findByRole('button', { name: 'More for answer-style' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Delete for good' }));
    await userEvent.click(screen.getAllByRole('button', { name: 'Delete for good' }).at(-1)!);
    await screen.findByLabelText('Your password');
    await userEvent.click(screen.getAllByRole('button', { name: 'Cancel' }).at(-1)!);
    expect(await screen.findByText(/type your password again/i)).toBeInTheDocument();
    expect(api.paths()).toEqual(['/api/v1/archive/delete']);
  });
});
