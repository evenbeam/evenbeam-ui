import { useMutation } from '@tanstack/react-query';
import { ArrowRight, Check, Play, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { Button, Card, CardHeader, EmptyState, ErrorState, LongWait, Modal, Mono, Table, Td, TextAreaField, Th } from '../components/ui';
import { t } from '../i18n';
import { formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import { useCanWrite, useWriteProject } from '../projects/ProjectContext';
import { CostNote } from '../spend/CostNote';
import { LABS } from './labApi';
import { LabShell, LabSides, type LabInfo } from './LabShell';
import { ModelSelect } from './ModelSelect';
import { SchemaChecker } from './schemaCheck';
import { SuiteFromSchema } from './SuiteFromSchema';
import type { Extraction, FieldType, ProbeReport, SchemaField } from './types';

const lab = LABS.schema;

export const SCHEMA_LAB: LabInfo = {
  title: t('Schema lab'),
  description: t('Does the model fill the fields that you need?'),
  node: 'schema_extract',
  standalone: 'schema',
  api: lab,
};

const TYPES: FieldType[] = ['string', 'enum', 'boolean', 'integer', 'number', 'array'];
const KINDS: Record<FieldType, string> = { string: t('text'), enum: t('one of a list'), boolean: t('yes or no'), integer: t('whole number'), number: t('number'), array: t('a list') };

interface FieldRow extends SchemaField {
  id: number;
  allowed: string;
}

export function SchemaLab() {
  const [window, setWindow] = useState<'probe' | 'gate' | null>(null);
  const canDraft = useCanWrite('version.create');
  const [fields, setFields] = useState<FieldRow[]>([{ id: 1, name: '', type: 'string', description: '', required: true, allowed: '' }]);
  const [text, setText] = useState('');
  const [model, setModel] = useState('');

  const schema: SchemaField[] = fields.map(({ name, type, description, required, allowed }) => ({
    name: name.trim(),
    type,
    description,
    required,
    enum_values:
      type === 'enum'
        ? allowed
            .split(',')
            .map((value) => value.trim())
            .filter(Boolean)
        : null,
  }));
  const names = schema.map((field) => field.name);
  const invalid = names.some((name) => !/^[A-Za-z_]\w*$/.test(name)) || new Set(names).size !== names.length || schema.some((field) => field.type === 'enum' && !field.enum_values?.length);

  const extract = useMutation({
    mutationFn: () => lab.post<Extraction>('/extract', { raw_text: text, schema_fields: schema, model: model || null }),
  });
  const probe = useMutation({
    mutationFn: () => lab.post<ProbeReport>('/probe/empty-input', { schema_fields: schema, model: model || null }),
  });

  const update = (id: number, patch: Partial<FieldRow>) => setFields((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  const project = useWriteProject();
  const body = { raw_text: text, model: model || null };
  const check = extract.data ? new SchemaChecker(schema).check(extract.data.extracted_data) : null;


  return (
    <LabShell
      info={SCHEMA_LAB}
      missing={invalid ? t('name each field, and give a list its values') : text.trim() ? null : t('write a text to read')}
      actions={
        <>
          <CostNote project={project?.slug ?? ''} work={invalid || !text.trim() ? null : { lab: { lab: 'schema', path: '/extract', body } }} />
          <Button variant="primary" onClick={() => extract.mutate()} busy={extract.isPending} disabled={invalid || !text.trim()}>
            <Play aria-hidden className="size-4" /> {t('Extract')}
          </Button>
        </>
      }
    >
      <LabSides
        wide="left"
        left={
          <Card className="overflow-hidden">
            <CardHeader
              title={t('Fields')}
              actions={
                <Button size="sm" onClick={() => setFields((rows) => [...rows, { id: Math.max(...rows.map((row) => row.id)) + 1, name: '', type: 'string', description: '', required: true, allowed: '' }])}>
                  <Plus aria-hidden className="size-4" /> {t('Add a field')}
                </Button>
              }
            />
            <Table>
              <thead>
                <tr>
                  <Th>{t('Field')}</Th>
                  <Th>{t('Kind')}</Th>
                  <Th>{t('Allowed values')}</Th>
                  <Th>
                    <span className="sr-only">{t('Remove')}</span>
                  </Th>
                </tr>
              </thead>
              <tbody>
                {fields.map((row) => (
                  <tr key={row.id}>
                    <Td>
                      <input
                        aria-label={t('Field name')}
                        value={row.name}
                        onChange={(event) => update(row.id, { name: event.target.value })}
                        className="w-full h-[34px] rounded-lg border border-line-strong bg-well px-2 font-mono text-xs"
                      />
                    </Td>
                    <Td>
                      <select
                        aria-label={t('Field type')}
                        value={row.type}
                        onChange={(event) => update(row.id, { type: event.target.value as FieldType })}
                        className="h-[34px] rounded-lg border border-line-strong bg-well px-2 text-[13px]"
                      >
                        {TYPES.map((type) => (
                          <option key={type} value={type}>
                            {KINDS[type]}
                          </option>
                        ))}
                      </select>
                    </Td>
                    <Td>
                      <input
                        aria-label={t('Allowed values')}
                        disabled={row.type !== 'enum'}
                        placeholder={row.type === 'enum' ? 'a, b, c' : ''}
                        value={row.type === 'enum' ? row.allowed : ''}
                        onChange={(event) => update(row.id, { allowed: event.target.value })}
                        className="w-full h-[34px] rounded-lg border border-line-strong bg-well px-2 font-mono text-xs disabled:opacity-40"
                      />
                    </Td>
                    <Td>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={t('Remove {0}', row.name || 'field')}
                        disabled={fields.length === 1}
                        onClick={() => setFields((rows) => rows.filter((item) => item.id !== row.id))}
                      >
                        <Trash2 aria-hidden className="size-4" />
                      </Button>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <div className="flex flex-col gap-4 border-t border-line px-[18px] py-4">
              <TextAreaField label={t('Text to read')} rows={4} value={text} onChange={(event) => setText(event.target.value)} className="font-sans text-sm" />
              <ModelSelect value={model} onChange={setModel} />
            </div>
          </Card>
        }
        right={
          <>
            {extract.error && <ErrorState error={extract.error} />}
            {probe.error && <ErrorState error={probe.error} />}
            <Card className="overflow-hidden">
              <CardHeader title={t('Result')} note={extract.data && formatSeconds(extract.data.latency_s)} />
              {extract.isPending ? (
                <LongWait />
              ) : extract.data && check ? (
                <dl className="text-[13px]">
                  {schema.map((field) => {
                    const fits = !check.wrong.includes(field.name);
                    return (
                      <div key={field.name} className="eb-enter flex min-h-11 items-center gap-3 border-t border-line px-[18px] py-2.5">
                        <dt className="w-32 shrink-0 truncate font-mono text-xs text-ink-muted">{field.name}</dt>
                        <dd className="min-w-0 flex-1 break-words text-ink">{say(extract.data.extracted_data[field.name])}</dd>
                        <dd className={cn('flex shrink-0 items-center gap-1.5 text-xs', fits ? 'text-pass' : 'text-fail')}>
                          {fits ? <Check aria-hidden className="size-3.5" /> : <X aria-hidden className="size-3.5" />}
                          {fits ? t('fits') : t('does not fit')}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              ) : (
                <EmptyState title={t('Nothing ran yet.')} />
              )}
              <div className="flex flex-col items-start gap-3 border-t border-line px-[18px] py-4">
                <span className="flex flex-wrap items-center gap-3">
                  <Button size="sm" onClick={() => probe.mutate(undefined, { onSuccess: () => setWindow('probe') })} busy={probe.isPending} disabled={invalid}>
                    {t('Test with an empty text')}
                  </Button>
                  <span className="text-xs text-ink-muted">{t('does it invent a value?')}</span>
                </span>
                {canDraft && (
                  <Button size="sm" disabled={invalid} onClick={() => setWindow('gate')}>
                    <ArrowRight aria-hidden className="size-4" /> {t('Use this schema in a gate')}
                  </Button>
                )}
              </div>
            </Card>
          </>
        }
      />
      {window === 'probe' && probe.data && <ProbeWindow report={probe.data} onClose={() => setWindow(null)} />}
      {window === 'gate' && <SuiteFromSchema fields={schema} invalid={invalid} onClose={() => setWindow(null)} />}
    </LabShell>
  );
}

/** A value in words: an empty field says so. */
function say(value: unknown): string {
  if (value === null || value === undefined || value === '') return t('empty');
  if (typeof value === 'boolean') return value ? t('yes') : t('no');
  return Array.isArray(value) ? value.join(', ') : String(value);
}

function ProbeWindow({ report, onClose }: { report: ProbeReport; onClose: () => void }) {
  return (
    <Modal title={t('Texts with no data')} note={t('{0} of {1} stayed empty', report.refused, report.n)} onClose={onClose}>
      <p className="pb-3 text-[13px] text-ink-soft">{t('A text with no data must give empty fields. A value here is invented.')}</p>
      <Table>
        <thead>
          <tr>
            <Th>{t('Input')}</Th>
            <Th>{t('Outcome')}</Th>
            <Th>{t('Output')}</Th>
          </tr>
        </thead>
        <tbody>
          {report.samples.map((sample, index) => (
            <tr key={index}>
              <Td>
                <Mono>{JSON.stringify(sample.input)}</Mono>
              </Td>
              <Td className={sample.outcome === 'refused' ? 'text-pass' : 'text-fail'}>{sample.outcome === 'refused' ? t('refused') : t('invents data')}</Td>
              <Td>
                <Mono className="text-xs">{sample.error ?? JSON.stringify(sample.output)}</Mono>
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Modal>
  );
}
