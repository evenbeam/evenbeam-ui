import type { AuditEntry } from '../api/types';
import { t } from '../i18n';

/** What an action did, as a sentence; "{0}" is the thing it did it to. */
const SAID: Record<string, string> = {
  'agent.create': t('created the agent {0}'),
  'agent.update': t('changed the agent {0}'),
  'agent.gate_settings': t('changed the gate of {0}'),
  'agent.archive': t('archived the agent {0}'),
  'agent.restore': t('brought the agent {0} back'),
  'version.create': t('wrote {0}'),
  'version.rollback': t('went back to {0}'),
  'version.gate_override': t('put {0} live without a gate'),
  'gate.run': t('ran a gate of {0}'),
  'revalidation.night': t('ran the nightly check'),
  'asset.create': t('added {0}'),
  'asset.version': t('added {0}'),
  'asset.official': t('made {0} official'),
  'asset.rename': t('renamed {0}'),
  'asset.fields': t('set the fields of {0}'),
  'prompt.create': t('wrote the prompt {0}'),
  'prompt.version': t('wrote {0}'),
  'workflow.create': t('saved the workflow {0}'),
  'workflow.version': t('saved {0}'),
  'project.create': t('created the project {0}'),
  'project.update': t('changed the project {0}'),
  'project.member_set': t('set a role in {0}'),
  'project.member_remove': t('took a person out of {0}'),
  'team.create': t('created the team {0}'),
  'team.update': t('changed the team {0}'),
  'team.member_set': t('set a role in the team {0}'),
  'team.member_remove': t('took a person out of the team {0}'),
  'invite.create': t('made an invite link for {0}'),
  'invite.accept': t('joined {0}'),
  'invite.revoke': t('cancelled an invite link of {0}'),
  'api_key.create': t('made the API key {0}'),
  'api_key.revoke': t('ended the API key {0}'),
  'auth.login': t('signed in'),
  'auth.login_failed': t('could not sign in as {0}'),
  'access.refused': t('was refused at {0}'),
  'user.create': t('added the person {0}'),
  'user.activate': t('let {0} in again'),
  'user.deactivate': t('closed the account of {0}'),
  'user.erase': t('erased the data of {0}'),
  'user.admin_give': t('made {0} an admin'),
  'user.admin_take': t('took the admin rights of {0}'),
  'user.auditor_give': t('made {0} an auditor'),
  'user.auditor_take': t('ended the audit rights of {0}'),
  'user.password_link': t('made a password link for {0}'),
  'user.password_link_cancel': t('cancelled the password link of {0}'),
  'user.password_change': t('changed the own password'),
  'user.password_reset': t('set a password with a link'),
  'user.sign_out': t('signed {0} out everywhere'),
  'user.profile_change': t('changed the own name'),
  'quota.set': t('changed a limit of {0}'),
  'quota.exceeded': t('reached a limit of {0}'),
  'provider.key.set': t('set the key of {0}'),
  'provider.key.remove': t('removed the key of {0}'),
  'provider.add': t('added the provider {0}'),
  'provider.remove': t('removed the provider {0}'),
  'provider.prices': t('changed the prices'),
  'provider.projects': t('changed who can use {0}'),
  'provider.denied': t('was not allowed to use {0}'),
  'gateway.egress': t('changed what can leave: {0}'),
  'outbound.allowed': t('allowed {0}'),
  'outbound.refused': t('refused {0}'),
  'outbound.asked': t('asked for {0}'),
  'labs.power': t('changed when the labs run'),
  'operation.settings': t('changed the settings'),
  'keeping.settings': t('changed how long data stays'),
  'keeping.night': t('deleted old data'),
  'messages.team': t('changed the messages of {0}'),
  'messages.project': t('changed the messages of {0}'),
  'check_service.save': t('saved the check service {0}'),
  'check_service.remove': t('removed the check service {0}'),
};

const STAGES: Record<string, string> = { candidate: t('made {0} a candidate'), production: t('put {0} live'), retired: t('retired {0}'), draft: t('made {0} a draft again') };

/** The audit log in words. */
export class AuditWords {
  /** The sentence before and after the name of the thing, and that name. */
  static of(entry: AuditEntry): { before: string; name: string; after: string } {
    const name = AuditWords.thing(entry.target);
    const stage = entry.action === 'version.stage' ? STAGES[String(entry.detail.stage ?? entry.detail.to ?? '')] : undefined;
    // An action without words still says what it is.
    const said = stage ?? SAID[entry.action] ?? `${entry.action.replaceAll(/[._]/g, ' ')} {0}`;
    const [before, after] = said.split('{0}');
    return { before, name: after === undefined ? '' : name, after: after ?? '' };
  }

  /** "version:support/refund-bot@v2" is refund-bot v2. */
  static thing(target: string): string {
    const path = target.replace(/^(agent|version|asset|dataset|corpus|prompt|workflow|project|team|user|suite|check_service|provider|api_key|model|host):/, '');
    return path.split('/').pop()!.replace(/@v?(\d+)$/, ' v$1');
  }

  /** The entries of each day, newest first. */
  static days(entries: AuditEntry[]): { key: string; entries: AuditEntry[] }[] {
    const days: { key: string; entries: AuditEntry[] }[] = [];
    for (const entry of entries) {
      const key = new Date(entry.at).toDateString();
      if (days.at(-1)?.key !== key) days.push({ key, entries: [] });
      days.at(-1)!.entries.push(entry);
    }
    return days;
  }

  /** The list as a file for a spreadsheet. */
  static csv(entries: AuditEntry[]): string {
    const rows = entries.map((entry) => [entry.at, entry.actor ?? '', entry.action, entry.target, entry.reason]);
    return [['time', 'who', 'action', 'target', 'reason'], ...rows].map((row) => row.map(AuditWords.cell).join(',')).join('\n');
  }

  /** A text that starts like a formula stays a text in the spreadsheet. */
  private static cell(text: string): string {
    return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
  }
}
