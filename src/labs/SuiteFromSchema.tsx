import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useSuite } from '../api/queries';
import { useSaveOwnSuite } from '../api/suites';
import { Button, Card, CardHeader, SelectField, TextField } from '../components/ui';
import { t } from '../i18n';
import { useCanWrite, useWriteProject } from '../projects/ProjectContext';
import { SchemaSuite } from './SchemaSuite';
import type { SchemaField } from './types';

/** Takes the schema of the lab to a test suite of the project, as a draft. */
export function SuiteFromSchema({ fields, invalid }: { fields: SchemaField[]; invalid: boolean }) {
  const project = useWriteProject()?.slug ?? '';
  const canWrite = useCanWrite('version.create');
  const base = useSuite(SchemaSuite.BASE).data?.suite;
  const save = useSaveOwnSuite(project);
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [picked, setPicked] = useState('');
  const answer = fields.some((field) => field.name === picked) ? picked : (fields[0]?.name ?? '');
  if (!canWrite) return null;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!base) return;
    save.mutate(
      { name, base: `${SchemaSuite.BASE}@${base.version ?? '1'}`, suite: new SchemaSuite(fields).from(base, name, answer) },
      { onSuccess: (own) => navigate(`/suites/${own.project}/${own.name}`) },
    );
  };
  return (
    <Card>
      <CardHeader title={t('Use this schema in a gate')} />
      <form onSubmit={submit} className="grid gap-4 px-[18px] pb-4 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
        <TextField label={t('Name')} required value={name} onChange={(event) => setName(event.target.value.toLowerCase())} hint={t('Small letters, numbers and “-”.')} error={save.error?.message} />
        <SelectField label={t('Field to compare with the dataset')} value={answer} onChange={(event) => setPicked(event.target.value)}>
          {fields.map((field, index) => (
            <option key={index}>{field.name}</option>
          ))}
        </SelectField>
        <Button type="submit" className="sm:mt-[26px]" busy={save.isPending} disabled={invalid || !base || !/^[a-z0-9][a-z0-9-]*$/.test(name)}>
          {t('Start the draft')}
        </Button>
      </form>
    </Card>
  );
}
