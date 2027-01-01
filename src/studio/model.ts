import type { Edge, Node } from '@xyflow/react';
import type { NodeDescription, ValidationIssue } from '../api/types';
import type { NodeResult } from './nodeResult';

/** The data of one node on the canvas. */
export interface StudioNodeData extends Record<string, unknown> {
  spec: NodeDescription;
  config: Record<string, unknown>;
  /** Status in the run that the canvas shows, if any. */
  status?: string;
  issues: ValidationIssue[];
  /** What it gave in that run, or how far it is. */
  result?: NodeResult;
  /** No other node reads its result. */
  unused?: boolean;
}

export type StudioNode = Node<StudioNodeData, 'studio'>;
/** ``waits``: nothing came yet. ``held``: the run is paused or stopped there. */
export type LineState = 'idle' | 'waits' | 'runs' | 'held' | 'done';
export type StudioEdge = Edge<{ portType: string; state?: LineState }>;

/** A JSON Schema as Pydantic writes it for a node config. */
export interface JsonSchema {
  type?: string;
  title?: string;
  description?: string;
  default?: unknown;
  enum?: unknown[];
  const?: unknown;
  items?: JsonSchema;
  anyOf?: JsonSchema[];
  properties?: Record<string, JsonSchema>;
  required?: string[];
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  minLength?: number;
  $ref?: string;
  $defs?: Record<string, JsonSchema>;
  additionalProperties?: boolean | JsonSchema;
}

/** Colours of the port types, for handles and edges. */
export const PORT_COLORS: Record<string, string> = {
  dataset: '#60a5fa',
  model: '#f472b6',
  prompt: '#a78bfa',
  predictions: '#22d3ee',
  rate: '#4ade80',
  latency: '#4ade80',
  scores: '#4ade80',
  comparison: '#4ade80',
  verdict: '#4ade80',
  report: '#d4d4d8',
  lab_result: '#38bdf8',
};

export function portColor(type: string): string {
  return PORT_COLORS[type] ?? '#a1a1aa';
}
