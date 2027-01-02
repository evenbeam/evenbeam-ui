import type { Me } from '../api/types';
import { Access } from './access';

const engineer: Me = {
  user_id: 2,
  username: 'eng',
  display_name: 'Eng',
  is_admin: false, is_auditor: false,
  roles: { support: 'engineer' },
  permissions: { support: ['gate.run', 'version.read'] },
  tour_seen: true, two_step: false, two_step_needed: false, admins: [],
  admin_permissions: [],
  own_projects: [],
  project_roles: {},
  project_permissions: {},
};

describe('Access', () => {
  it('checks permissions per team', () => {
    const access = new Access(engineer);
    expect(access.can('gate.run', 'support')).toBe(true);
    expect(access.can('gate.run', 'ops')).toBe(false);
    expect(access.can('version.promote', 'support')).toBe(false);
    expect(access.can('gate.run')).toBe(true);
  });

  it('lets an admin do everything', () => {
    const access = new Access({ ...engineer, is_admin: true, is_auditor: false, roles: {}, permissions: {}, admin_permissions: ['audit.read'] });
    expect(access.can('version.promote', 'any-team')).toBe(true);
    expect(access.canAdmin('audit.read')).toBe(true);
    expect(new Access(engineer).canAdmin('audit.read')).toBe(false);
  });

  it('knows its own project from one that it does not know', () => {
    const access = new Access({ ...engineer, personal_project: 'eng', own_projects: ['eng', 'second'], project_permissions: { billing: ['run.stop'] } });
    expect(access.canIn('run.stop', null, 'eng')).toBe(true);
    expect(access.canIn('agent.create', null, 'second')).toBe(true);
    expect(access.canIn('run.stop', null, 'billing')).toBe(true);
    expect(access.canIn('agent.create', null, 'billing')).toBe(false);
    expect(access.canIn('run.stop', null, 'secret')).toBe(false);
  });
});
