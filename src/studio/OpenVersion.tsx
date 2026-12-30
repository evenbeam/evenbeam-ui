import { useEffect, useRef } from 'react';
import { useOpenRun, useVersionGates } from '../api/queries';
import type { Run } from '../api/types';
import { Spinner } from '../components/ui';
import { t } from '../i18n';

interface OpenVersionProps {
  agent: string;
  number: number;
  /** A try of this version is still open: its own graph comes with it. */
  onRun: (run: Run) => void;
  /** The gate of this version works now: its run opens read-only. */
  onGate: (runId: string) => void;
  /** Nothing works on it: the user chooses what to build. */
  onChoose: () => void;
}

/** Finds the run that works on the agent version in the address, e.g. ?agent=support/triage&v=2. It draws nothing by itself. */
export function OpenVersion({ agent, number, onRun, onGate, onChoose }: OpenVersionProps) {
  const [project, slug] = agent.split('/');
  const gates = useVersionGates(project, slug, number);
  const gateRun = gates.isPending ? undefined : (gates.data?.find((gate) => gate.verdict === null)?.run_id ?? null);
  const open = useOpenRun(project, `${agent}@v${number}`, gateRun);
  const given = useRef(false);
  useEffect(() => {
    if (given.current || open.isPending) return;
    given.current = true;
    if (open.data?.gate_id) onGate(open.data.id);
    else if (open.data) onRun(open.data);
    else onChoose();
  }, [open.isPending, open.data, onRun, onGate, onChoose]);
  return <Spinner label={t('Opening {0}', `${slug} v${number}`)} />;
}
