import { useNavigate } from 'react-router';
import { useGateSettings, useSaveGateSettings } from '../api/queries';
import type { AssetDetail } from '../api/types';
import { Spinner, useToast } from '../components/ui';
import { t } from '../i18n';
import { UploadForm } from './UploadForm';

/** The upload that an agent page opened: the agent asks the new questions, and the page goes back to it. */
export function AgentUpload({ project, agent }: { project: string; agent: string }) {
  const toast = useToast();
  const navigate = useNavigate();
  const settings = useGateSettings(project, agent).data;
  const save = useSaveGateSettings(project, agent);
  if (!settings) return <Spinner />;
  // Awaited: the first dataset of a project moves the form on the page, and callbacks of a removed form do not run.
  const use = async (asset: AssetDetail) => {
    try {
      await save.mutateAsync({ ...settings.settings, dataset: asset.name, dataset_version_id: null });
      toast(t('The gates of {0} ask {1} now.', agent, asset.name), 'success');
      void navigate(`/agents/${project}/${agent}`);
    } catch (error) {
      toast((error as Error).message, 'error');
    }
  };
  return <UploadForm kind="dataset" onCreated={(asset) => void use(asset)} agent={{ slug: agent, fields: settings.required_fields }} />;
}
