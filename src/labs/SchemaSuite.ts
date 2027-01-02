import type { Suite } from '../api/types';
import type { SchemaField } from './types';

/** A test suite that checks answers against the schema of the lab. */
export class SchemaSuite {
  static readonly BASE = 'extraction';

  constructor(private readonly fields: SchemaField[]) {}

  get jsonSchema(): Record<string, unknown> {
    return {
      type: 'object',
      required: this.fields.filter((field) => field.required).map((field) => field.name),
      properties: Object.fromEntries(this.fields.map((field) => [field.name, SchemaSuite.property(field)])),
    };
  }

  /** ``answer``: the field that the dataset has the right value for. */
  from(base: Suite, name: string, answer: string): Suite {
    const checks = { ...base.checks };
    if (!this.fields.some((field) => field.type === 'enum')) delete checks.enum_valid;
    return {
      ...base,
      name,
      description: '',
      dataset: { ...base.dataset, expected_field: answer },
      json_schema: this.jsonSchema,
      scorer: { ...base.scorer, name: 'json_field', field: answer },
      checks,
    } as Suite;
  }

  private static property(field: SchemaField): Record<string, unknown> {
    const about = field.description ? { description: field.description } : {};
    return field.type === 'enum' ? { ...about, enum: field.enum_values ?? [] } : { ...about, type: field.type };
  }
}
