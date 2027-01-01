import { BaseEdge, getBezierPath, type EdgeProps } from '@xyflow/react';
import type { StudioEdge } from './model';

/** A line between two nodes: quiet before a run, with moving dots while something goes along it, lit after. */
export function BeamLine({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, style, data, selected }: EdgeProps<StudioEdge>) {
  const [path] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition });
  const colour = String(style?.stroke ?? 'var(--eb-line-strong)');
  const state = data?.state ?? 'idle';
  if (state === 'waits') return <BaseEdge path={path} style={{ stroke: 'var(--eb-node-line)', strokeWidth: 1.5, strokeDasharray: '5 5' }} />;
  if (state === 'idle') return <BaseEdge path={path} style={{ ...style, strokeWidth: selected ? 2.5 : 1.75, strokeOpacity: selected ? 1 : (style?.opacity ?? 0.6) }} />;
  return (
    <>
      {state !== 'held' && <path aria-hidden d={path} fill="none" stroke={colour} strokeOpacity={0.16} strokeWidth={8} />}
      <BaseEdge path={path} style={{ stroke: colour, strokeWidth: 2, strokeOpacity: state === 'done' ? 0.9 : 0.45 }} />
      {state !== 'done' && <path aria-hidden d={path} fill="none" stroke={colour} strokeWidth={5} strokeLinecap="round" strokeDasharray="1 15" className={state === 'runs' ? 'eb-beam' : undefined} />}
    </>
  );
}
