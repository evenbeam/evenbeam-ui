import { Plus, RotateCw } from 'lucide-react';
import { useState } from 'react';
import type { DatasetFields as Report, FieldReport, FieldRule } from '../api/types';
import { Button, ErrorState, Facts, Mono, Progress, Spinner, Table, Td, Th, useToast } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { useFields, useSetFields } from './api';
import { FieldWindow } from './FieldWindow';
import { FieldWords, KIND_LOOK, type FieldKind } from './fields';

const NEW: FieldRule = { name: '', kind: 'text', use: 'none', required: false, unique: false, max_length: null, values: [], case_sensitive: true, minimum: null, maximum: null };

/** What each field of a dataset holds, and how many rows fit. */
export function DatasetFields({ id, canWrite }: { id: number; canWrite: boolean }) {
  const fields = useFields(id);
  const save = useSetFields(id);
  const toast = useToast();
  // The name of the field in the window; "" adds one.
  const [editing, setEditing] = useState<string | null>(null);
  if (fields.error) return <ErrorState error={fields.error} />;
  if (!fields.data) return <Spinner />;
  const report = fields.data;
  const rules = report.fields.map((field) => field.rule);
  const write = (next: FieldRule[]) =>
    save.mutate(next, {
      onSuccess: () => {
        setEditing(null);
        toast(t('The fields are saved.'), 'success');
      },
    });
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-muted">{report.saved ? t('New rows must fit these rules.') : t('We found these in your rows. Save them, and new rows must fit.')}</p>
        <div className="flex flex-wrap gap-2">
          <Button busy={fields.isFetching} onClick={() => void fields.refetch()}>
            <RotateCw aria-hidden className="size-4" /> {t('Check all rows')}
          </Button>
          {canWrite && (
            <Button onClick={() => setEditing('')}>
              <Plus aria-hidden className="size-4" /> {t('Add a field')}
            </Button>
          )}
          {canWrite && !report.saved && (
            <Button variant="primary" busy={save.isPending} onClick={() => write(rules)}>
              {t('Save these fields')}
            </Button>
          )}
        </div>
      </div>
      {save.error && editing === null && <ErrorState error={save.error} />}
      <Table aria-label={t('Fields')}>
        <thead>
          <tr>
            <Th>{t('Field')}</Th>
            <Th>{t('Kind')}</Th>
            <Th>{t('Rule')}</Th>
            <Th>{t('Used as')}</Th>
            <Th>{t('Rows that fit')}</Th>
            {canWrite && (
              <Th>
                <span className="sr-only">{t('Actions')}</span>
              </Th>
            )}
          </tr>
        </thead>
        <tbody>
          {report.fields.map(({ rule, fits }) => (
            <tr key={rule.name}>
              <Td>
                <Mono>{rule.name}</Mono>
              </Td>
              <Td>
                <KindMark kind={rule.kind} />
              </Td>
              <Td className="max-w-xs">{FieldWords.rule(rule)}</Td>
              <Td className={rule.use === 'none' ? 'text-ink-muted' : rule.use === 'answer' ? 'text-link' : undefined}>{FieldWords.use(rule.use)}</Td>
              <Td>
                <div className="flex min-w-44 items-center gap-2.5">
                  <span className="flex-1">
                    <Progress value={report.rows ? fits / report.rows : 1} tone={fits === report.rows ? 'pass' : 'fail'} label={t('Rows that fit {0}', rule.name)} />
                  </span>
                  <span className="text-[13px] tabular-nums">{t('{0} of {1}', fits, report.rows)}</span>
                </div>
              </Td>
              {canWrite && (
                <Td>
                  <Button size="sm" aria-label={t('Change {0}', rule.name)} onClick={() => setEditing(rule.name)}>
                    {t('Change')}
                  </Button>
                </Td>
              )}
            </tr>
          ))}
        </tbody>
      </Table>
      <Misfits report={report} />
      <div className="grid gap-4 lg:grid-cols-2">
        {report.fields
          .filter((field) => (field.values?.length ?? 0) > 1)
          .map((field) => (
            <Values key={field.rule.name} field={field} />
          ))}
        <section aria-label={t('When a row does not fit')} className="rounded-xl border border-line text-[13px]">
          <h3 className="px-4 py-3 text-sm font-semibold text-strong">{t('When a row does not fit')}</h3>
          <Facts
            plain
            facts={[
              { name: t('In the app'), value: t('the version cannot be saved') },
              { name: t('In a file'), value: t('the import shows the rows before it adds them') },
              { name: t('In a gate'), value: t('the gate does not start') },
            ]}
          />
        </section>
      </div>
      {editing !== null && (
        <FieldWindow
          id={id}
          rule={rules.find((rule) => rule.name === editing) ?? NEW}
          others={rules.filter((rule) => rule.name !== editing)}
          busy={save.isPending}
          error={save.error}
          onSave={(rule) => write(editing === '' ? [...rules, rule] : rules.map((item) => (item.name === editing ? rule : item)))}
          onRemove={editing === '' ? undefined : () => write(rules.filter((rule) => rule.name !== editing))}
          onClose={() => {
            save.reset();
            setEditing(null);
          }}
        />
      )}
    </>
  );
}

export function KindMark({ kind }: { kind: FieldKind }) {
  const { icon: Icon, colour } = KIND_LOOK[kind];
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-strong">
      <Icon aria-hidden className={cn('size-4', colour)} /> {FieldWords.kind(kind)}
    </span>
  );
}

function Misfits({ report }: { report: Report }) {
  if (report.misfits.length === 0) return null;
  return (
    <section aria-label={t('Rows that do not fit')} className="flex flex-col gap-2 rounded-xl border border-line bg-well p-4">
      <h3 className="text-sm font-semibold text-strong">{t('Rows that do not fit')}</h3>
      <p className="text-[13px] text-ink-muted">{t('A gate does not start until every row fits.')}</p>
      <ul className="flex flex-col gap-1.5 text-[13px]">
        {report.misfits.map((misfit) => (
          <li key={`${misfit.row}-${misfit.field}`}>
            <b className="font-semibold text-strong">{t('Row {0}', misfit.row)}</b> <Mono>{misfit.field}</Mono>: {misfit.problem}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** How often each value comes: a model that always says the most common one gets that share. */
function Values({ field }: { field: FieldReport }) {
  const values = field.values ?? [];
  const all = values.reduce((sum, value) => sum + value.rows, 0);
  const most = values.reduce((a, b) => (b.rows > a.rows ? b : a));
  return (
    <section aria-label={t('Values of {0}', field.rule.name)} className="flex flex-col gap-2.5 rounded-xl border border-line p-4 text-[13px]">
      <h3 className="text-sm font-semibold text-strong">{t('Values of {0}', field.rule.name)}</h3>
      {values.map((value) => (
        <div key={value.value} className="flex items-center gap-3">
          <span className="w-28 truncate" title={value.value}>
            {value.value}
          </span>
          <div className="flex-1">
            <Progress value={value.rows / all} label={value.value} />
          </div>
          <span className="w-10 text-right tabular-nums">{value.rows}</span>
        </div>
      ))}
      {field.rule.use === 'answer' && <p className="text-ink-muted">{t('A model that always says {0} gets {1}%.', most.value, Math.round((most.rows * 100) / all))}</p>}
    </section>
  );
}
