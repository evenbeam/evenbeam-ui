import { useMemo } from 'react';
import { useAgentDatasets, useAssets, useGateSettings, useSuite, useVersions } from '../api/queries';
import type { Workflow } from '../api/types';
import { WorkflowStart } from './WorkflowStart';

interface AgentWorkflows {
  /** Its questions and who answers them, without the checks. */
  parts?: Workflow;
  /** Its gate; missing when the suite needs nodes outside the usual line. */
  workflow?: Workflow;
  error: Error | null;
}

/** What Studio can take from an agent version. */
export function useAgentWorkflow(project: string, agent: string, number: number): AgentWorkflows {
  const versions = useVersions(project, agent);
  const settings = useGateSettings(project, agent);
  const datasets = useAgentDatasets(project, agent);
  const detail = useSuite(settings.data?.suite.split('@')[0] ?? null, project);
  const version = versions.data?.find((item) => item.number === number);
  const suite = detail.data?.suite;
  const documents = useAssets('corpus', project);
  const ready = !datasets.isPending && !documents.isPending;
  const workflow = useMemo(
    () => (version && suite && settings.data && ready && WorkflowStart.fits(suite) ? WorkflowStart.ofVersion(version, suite, settings.data, datasets.data, documents.data) : undefined),
    [version, suite, settings.data, ready, datasets.data, documents.data],
  );
  const parts = useMemo(() => (version && suite && ready ? WorkflowStart.partsOf(version, suite, datasets.data, documents.data) : undefined), [version, suite, ready, datasets.data, documents.data]);
  return { parts, workflow, error: versions.error ?? settings.error ?? detail.error };
}
