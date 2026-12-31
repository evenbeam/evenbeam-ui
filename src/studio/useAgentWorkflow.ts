import { useMemo } from 'react';
import { useAgentDatasets, useGateSettings, useSuite, useVersions } from '../api/queries';
import type { Workflow } from '../api/types';
import { WorkflowStart } from './WorkflowStart';

interface AgentWorkflows {
  /** Its questions, model and prompt, without lines. */
  parts?: Workflow;
  /** 1: one call of a model. */
  steps: number;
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
  const fits = !version || !suite || WorkflowStart.fits(version, suite);
  const workflow = useMemo(
    () => (version && suite && settings.data && !datasets.isPending && fits ? WorkflowStart.ofVersion(version, suite, settings.data, datasets.data) : undefined),
    [version, suite, settings.data, datasets.isPending, datasets.data, fits],
  );
  const parts = useMemo(() => (version && suite && !datasets.isPending ? WorkflowStart.partsOf(version, suite, datasets.data) : undefined), [version, suite, datasets.isPending, datasets.data]);
  return { steps: version ? WorkflowStart.steps(version) : 1, parts, workflow, error: versions.error ?? settings.error ?? detail.error };
}
