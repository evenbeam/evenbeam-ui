import { useLocation } from 'react-router';
import { useAssets, useImports, usePrompts } from '../api/queries';
import { LinkTabs } from '../components/ui';
import { t } from '../i18n';
import { useInstalledLabs } from '../labs/installed';
import { LABS } from './navigation';

/** What the agents of a project work with, and the archive. */
export function DataTabs() {
  const { pathname } = useLocation();
  const datasets = useAssets('dataset');
  const documents = useAssets('corpus');
  const prompts = usePrompts();
  const imports = useImports();
  const items = [
    { label: t('Datasets'), to: '/datasets', count: datasets.data?.length },
    { label: t('Prompts'), to: '/prompts', count: prompts.data?.length },
    { label: t('Documents'), to: '/documents', count: documents.data?.length },
    { label: t('From production'), to: '/imports', count: imports.data?.length },
  ];
  return <LinkTabs label={t('Data pages')} items={items.map((item) => ({ ...item, active: pathname.startsWith(item.to) }))} />;
}

/** The labs that this deployment runs. */
export function LabTabs({ lab }: { lab: string }) {
  const installed = useInstalledLabs();
  return <LinkTabs label={t('Labs')} items={LABS.filter((item) => installed.isInstalled(item.lab)).map((item) => ({ label: item.label, to: item.to, active: item.lab === lab }))} />;
}
