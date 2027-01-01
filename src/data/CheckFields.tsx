import { Check, X } from 'lucide-react';
import type { FieldRule, FileCheck } from '../api/types';
import { Button, Mono, SelectInput, Table, Td, Th } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { FieldWords, KINDS, USES, type FieldKind, type FieldUse } from './fields';
import { FileRepairs } from './FileRepairs';
import { Rows } from './Rows';

interface CheckFieldsProps {
  read: FileCheck;
  rules: FieldRule[];
  repairs: FileRepairs;
  busy: boolean;
  onRules: (rules: FieldRule[]) => void;
  onRepairs: (repairs: FileRepairs) => void;
}

const LONGEST = 40;

/** What each column of a new file holds, and the rows that do not fit (canvas: New dataset). */
export function CheckFields({ read, rules, repairs, busy, onRules, onRepairs }: CheckFieldsProps) {
  const report = read.report!;
  const set = (name: string, part: Partial<FieldRule>) => onRules(rules.map((rule) => (rule.name === name ? { ...rule, ...part } : rule)));
  const kindOf = (rule: FieldRule, kind: FieldKind): Partial<FieldRule> => ({ kind, values: kind === 'choice' ? FileRepairs.valuesOf(read, rule.name) : [], max_length: null, minimum: null, maximum: null });
  const example = (rule: FieldRule) => (rule.kind === 'choice' ? (rule.values ?? []).join(', ') : Rows.text(read.sample?.[0]?.[rule.name]));
  return (
    <div className={cn('flex flex-col gap-3.5 transition-opacity', busy && 'opacity-60')}>
      <section className="overflow-hidden rounded-xl border border-line">
        <Table aria-label={t('Fields')}>
          <thead>
            <tr>
              <Th className="pl-4">{t('Column')}</Th>
              <Th>{t('Kind')}</Th>
              <Th>{t('Used as')}</Th>
              <Th>{t('Example')}</Th>
              <Th>{t('Fits')}</Th>
            </tr>
          </thead>
          <tbody>
            {rules.map((rule) => {
              const fits = report.fields.find((field) => field.rule.name === rule.name)?.fits ?? report.rows;
              const all = fits === report.rows;
              return (
                <tr key={rule.name}>
                  <Td className="pl-4">
                    <Mono>{rule.name}</Mono>
                  </Td>
                  <Td>
                    <SelectInput label={t('Kind of {0}', rule.name)} value={rule.kind} onChange={(event) => set(rule.name, kindOf(rule, event.target.value as FieldKind))}>
                      {KINDS.map((kind) => (
                        <option key={kind} value={kind}>
                          {FieldWords.kind(kind)}
                        </option>
                      ))}
                    </SelectInput>
                  </Td>
                  <Td>
                    <SelectInput label={t('Use of {0}', rule.name)} value={rule.use} onChange={(event) => set(rule.name, { use: event.target.value as FieldUse })}>
                      {USES.map((use) => (
                        <option key={use} value={use}>
                          {FieldWords.use(use)}
                        </option>
                      ))}
                    </SelectInput>
                  </Td>
                  <Td className="max-w-48 truncate text-ink-muted" title={example(rule)}>
                    {example(rule).slice(0, LONGEST)}
                  </Td>
                  <Td className="whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      {all ? <Check aria-hidden className="size-4 text-done" /> : <X aria-hidden className="size-4 text-fail-bar" />}
                      {all ? fits : t('{0} of {1}', fits, report.rows)}
                    </span>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </section>
      <WrongRows read={read} rules={rules} repairs={repairs} onRepairs={onRepairs} />
    </div>
  );
}

function WrongRows({ read, rules, repairs, onRepairs }: Pick<CheckFieldsProps, 'read' | 'rules' | 'repairs' | 'onRepairs'>) {
  const misfits = read.report?.misfits ?? [];
  const rows = read.wrong_rows ?? [];
  if (rows.length === 0) return null;
  const wrong = [...new Set(misfits.map((misfit) => misfit.field))];
  const question = rules.find((rule) => rule.use === 'question' && !wrong.includes(rule.name))?.name;
  return (
    <section aria-label={t('Rows that do not fit')} className="overflow-hidden rounded-xl border border-line">
      <div className="flex flex-wrap items-center gap-3 px-4 py-2.5">
        <h3 className="flex-1 text-sm font-semibold text-strong">{rows.length === 1 ? t('1 row does not fit') : t('{0} rows do not fit', rows.length)}</h3>
        <span className="text-xs text-ink-muted">{`${misfits[0].field}: ${misfits[0].problem}`}</span>
        <Button size="sm" variant="ghost" onClick={() => onRepairs(repairs.leaveOut(rows.map((row) => row.row)))}>
          {rows.length === 1 ? t('Leave it out') : t('Leave them out')}
        </Button>
      </div>
      <Table>
        <thead>
          <tr>
            <Th className="pl-4">{t('Row')}</Th>
            {question && <Th>{question}</Th>}
            {wrong.map((field) => (
              <Th key={field}>{field}</Th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.row} className={cn(repairs.isOut(row.row) && 'opacity-50')}>
              <Td className="pl-4">{row.row}</Td>
              {question && <Td className="max-w-sm truncate">{Rows.text(row.fields[question])}</Td>}
              {wrong.map((field) => {
                const text = repairs.textOf(row.row, field) ?? Rows.text(row.fields[field]);
                const bad = misfits.find((misfit) => misfit.row === row.row && misfit.field === field);
                return (
                  <Td key={field}>
                    {repairs.isOut(row.row) ? (
                      <span className="text-ink-muted">{t('left out')}</span>
                    ) : bad ? (
                      <input
                        aria-label={t('{0} of row {1}', field, row.row)}
                        title={bad.problem}
                        value={text}
                        onChange={(event) => onRepairs(repairs.write(row.row, field, event.target.value))}
                        className={cn('h-9 w-full min-w-32 rounded-lg border bg-canvas px-2.5 text-[13px] text-ink focus:outline-none', repairs.solves(row.row, field, rules) ? 'border-pass-bar' : 'border-fail-bar')}
                      />
                    ) : (
                      text
                    )}
                  </Td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </Table>
    </section>
  );
}
