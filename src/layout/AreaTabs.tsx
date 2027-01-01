import { useLocation } from 'react-router';
import { useAssets, usePrompts } from '../api/queries';
import { useAccess } from '../auth/session';
import { LinkTabs } from '../components/ui';
import { t } from '../i18n';
import { useInstalledLabs } from '../labs/installed';
import { LABS } from './navigation';

/** Checks, labs, providers, people and audit: what keeps Evenbeam running. */
export function OperateTabs() {
  const { pathname } = useLocation();
  const access = useAccess();
  const items = [
    { label: t('Nightly checks'), to: '/checks', shown: true },
    { label: t('Labs'), to: '/operate/labs', shown: true },
    { label: t('Providers'), to: '/providers', shown: access?.canAdmin('platform.admin') },
    { label: t('People'), to: '/access', shown: true },
    { label: t('Daily tokens'), to: '/tokens', shown: access?.canAdmin('platform.admin') },
    { label: t('Settings'), to: '/settings', shown: access?.canAdmin('platform.admin') },
    { label: t('Audit log'), to: '/audit', shown: access?.canAdmin('audit.read') },
  ];
  return <LinkTabs label={t('Operate pages')} items={items.filter((item) => item.shown).map(({ label, to }) => ({ label, to, active: pathname === to }))} />;
}

/** What the agents of a project work with, and the archive. */
export function DataTabs() {
  const { pathname } = useLocation();
  const datasets = useAssets('dataset');
  const documents = useAssets('corpus');
  const prompts = usePrompts();
  const items = [
    { label: t('Datasets'), to: '/datasets', count: datasets.data?.length },
    { label: t('Prompts'), to: '/prompts', count: prompts.data?.length },
    { label: t('Documents'), to: '/documents', count: documents.data?.length },
    { label: t('From production'), to: '/imports' },
  ];
  const archive = { label: t('Archive'), to: '/archive', active: pathname === '/archive' };
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <LinkTabs label={t('Data pages')} items={items.map((item) => ({ ...item, active: pathname.startsWith(item.to) }))} />
      <LinkTabs label={t('Put away')} items={[archive]} />
    </div>
  );
}

/** The labs that this deployment runs. */
export function LabTabs({ lab }: { lab: string }) {
  const installed = useInstalledLabs();
  return <LinkTabs label={t('Labs')} items={LABS.filter((item) => installed.isInstalled(item.lab)).map((item) => ({ label: item.label, to: item.to, active: item.lab === lab }))} />;
}
