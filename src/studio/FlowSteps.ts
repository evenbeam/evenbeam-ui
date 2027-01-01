import type { FlowStep, NodeDescription } from '../api/types';

type ConfigSchema = NodeDescription['config_schema'];

/** The agent flow inside a node of the test board. */
export class FlowSteps {
  /** Null: the node is not an agent flow. */
  static of(config: Record<string, unknown>): FlowStep[] | null {
    return (config.flow as { steps?: FlowStep[] } | undefined)?.steps ?? null;
  }

  /** The settings of the node without the steps: they are not a form field. */
  static without(schema: ConfigSchema): ConfigSchema {
    const { flow: _, ...properties } = (schema.properties ?? {}) as Record<string, unknown>;
    return { ...schema, properties };
  }
}
