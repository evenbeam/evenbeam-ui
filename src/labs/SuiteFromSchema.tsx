import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useSuite } from '../api/queries';
import { useSaveOwnSuite } from '../api/suites';
import { Button, Modal, SelectField, TextField, WindowFoot } from '../components/ui';
import { t } from '../i18n';
import { useWriteProject } from '../projects/ProjectContext';
import { SchemaSuite } from './SchemaSuite';
import type { SchemaField } from './types';

/** Takes the schema of the lab to a test suite of the project, as a draft. */
export function SuiteFromSchema({ fields, invalid, onClose }: { fields: SchemaField[]; invalid: boolean; onClose: () => void }) {
  const project = useWriteProject()?.slug ?? '';
  const base = useSuite(SchemaSuite.BASE).data?.suite;
  const save = useSaveOwnSuite(project);
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [picked, setPicked] = useState('');
  const answer = fields.some((field) => field.name === picked) ? picked : (fields[0]?.name ?? '');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!base) return;
    save.mutate(
      { name, base: `${SchemaSuite.BASE}@${base.version ?? '1'}`, suite: new SchemaSuite(fields).from(base, name, answer) },
      { onSuccess: (own) => navigate(`/suites/${own.project}/${own.name}`) },
    );
  };
  return (
    <Modal size="md" title={t('Use this schema in a gate')} note={t('A draft of an own gate. You set its limits next.')} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField label={t('Name')} required value={name} onChange={(event) => setName(event.target.value.toLowerCase())} hint={t('Small letters, numbers and “-”.')} error={save.error?.message} />
        <SelectField label={t('Field to compare with the dataset')} value={answer} onChange={(event) => setPicked(event.target.value)}>
          {fields.map((field, index) => (
            <option key={index}>{field.name}</option>
          ))}
        </SelectField>
        <WindowFoot onCancel={onClose}>
        <Button type="submit" variant="primary" busy={save.isPending} disabled={invalid || !base || !/^[a-z0-9][a-z0-9-]*$/.test(name)}>
          {t('Start the draft')}
        </Button>
        </WindowFoot>
      </form>
    </Modal>
  );
}
