import type { ReactNode } from 'react';
import { StudioTabs } from '../flow/StudioTabs';
import { StateChip, type StateTone } from '../components/ui';
import { t } from '../i18n';
import { usePageTitle } from '../lib/usePageTitle';

interface StudioTopProps {
  /** The agent version and the run of the page, for the other board. */
  version?: string | null;
  run?: string | null;
  label: string;
  name: string;
  readOnly?: boolean;
  onName?: (name: string) => void;
  state?: { text: string; tone: StateTone } | null;
  /** The version, how far it is, what is not saved. */
  line?: ReactNode;
  children?: ReactNode;
}

/** The one line over both boards of the Studio: what is open, its state and what to do with it. */
export function StudioTop({ version, run, label, name, readOnly = false, onName, state, line, children }: StudioTopProps) {
  usePageTitle(name);
  return (
    <div className="flex min-h-[52px] flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-surface/60 px-5 py-2">
      <StudioTabs version={version} run={run} />
      <h1 className="ml-1 text-base font-semibold text-strong">
        {onName ? (
          <input
            aria-label={label}
            value={name}
            readOnly={readOnly}
            maxLength={100}
            onChange={(event) => onName(event.target.value)}
            className="field-sizing-content max-w-72 min-w-16 rounded-md border border-transparent bg-transparent px-1.5 py-0.5 hover:border-line focus:border-primary-500 focus:outline-none"
          />
        ) : (
          name
        )}
      </h1>
      {state && (
        <span role="status">
          <StateChip tone={state.tone}>{state.text}</StateChip>
        </span>
      )}
      <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 text-[13px] text-ink-muted">{line}</span>
      <span className="flex-1" />
      <span className="flex flex-wrap items-center gap-2">{children}</span>
    </div>
  );
}
