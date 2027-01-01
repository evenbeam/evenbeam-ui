import { useMemo } from 'react';
import type { FlowStep } from '../api/types';
import { ModelName } from '../agent/ModelPlace';
import { t } from '../i18n';
import { NodePicture } from '../studio/NodePicture';
import { useCorpusName } from './CorpusField';
import { FlowDraft } from './FlowDraft';
import { FlowLayout } from './FlowLayout';

const LOOK = {
  question: { picture: 'dataset_loader', colour: '#60a5fa' },
  search: { picture: 'retrieve', colour: '#f59e0b' },
  model: { picture: 'generate', colour: '#a78bfa' },
} as const;

/** The steps of an agent as a graph with the nodes and lines of the Studio. Read only. */
export function FlowGraph({ flow, project }: { flow: FlowDraft; project: string }) {
  const layout = useMemo(() => new FlowLayout(flow), [flow]);
  const inputs = flow.inputs();
  return (
    <div className="overflow-x-auto rounded-xl bg-well p-5">
      <div className="relative mx-auto" style={{ width: layout.width, height: layout.height }}>
        <svg aria-hidden className="absolute inset-0 overflow-visible" width={layout.width} height={layout.height}>
          {layout.lines.map((line) => (
            <path key={line.id} d={line.path} fill="none" stroke="var(--eb-line-strong)" strokeWidth={2.5} />
          ))}
        </svg>
        <ol aria-label={t('Steps')}>
          {layout.nodes.map(({ id, step, x, y }) => (
            <li
              key={id}
              className="eb-art-host absolute flex flex-col gap-1 rounded-xl border border-line-strong bg-pop px-3.5 py-2.5 shadow-[0_6px_16px_rgba(2,6,23,.3)]"
              style={{ left: x, top: y, width: FlowLayout.WIDTH, height: FlowLayout.HEIGHT }}
            >
              <NodeBody step={step} project={project} inputs={inputs} />
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function NodeBody({ step, project, inputs }: { step: FlowStep | null; project: string; inputs: string[] }) {
  const { picture, colour } = LOOK[step?.kind ?? 'question'];
  const kind = !step ? t('Start') : step.kind === 'search' ? t('Document search') : t('Model');
  return (
    <>
      <span className="flex items-center gap-1.5 text-[11px] leading-[14px] font-bold tracking-[.04em] uppercase" style={{ color: colour }}>
        <span aria-hidden className="size-[7px] rounded-full" style={{ background: colour }} />
        {kind}
      </span>
      <span className="truncate text-sm font-semibold text-strong">{step?.name ?? t('Question')}</span>
      <NodePicture type={picture} className="my-0.5" />
      <span className="truncate text-xs text-ink-muted">
        {!step ? <span className="font-mono">{(inputs.length ? inputs : ['question']).map((name) => `{${name}}`).join(' ')}</span> : step.kind === 'search' ? <CorpusName reference={step.corpus_ref} project={project} /> : <ModelName name={step.model} project={project} />}
      </span>
    </>
  );
}

function CorpusName({ reference, project }: { reference: string; project: string }) {
  return <>{useCorpusName(reference, project)}</>;
}
