import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useSaveOwnSuite } from '../api/suites';
import type { SuiteDetail } from '../api/types';
import { Button, Modal, SelectField, TextField, WindowFoot } from '../components/ui';
import { t } from '../i18n';

/** The name of an own gate; it starts as a copy of a built-in one. */
export function NewSuiteWindow({ detail, projects, onClose }: { detail: SuiteDetail; projects: { slug: string; name: string }[]; onClose: () => void }) {
  const [project, setProject] = useState(projects[0].slug);
  const save = useSaveOwnSuite(project);
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(
      { name: name.trim(), base: `${detail.suite.name}@${detail.suite.version ?? '1'}`, suite: { ...detail.suite, name: name.trim() } },
      { onSuccess: (own) => navigate(`/suites/${own.project}/${own.name}`) },
    );
  };
  return (
    <Modal title={t('Your own gate from {0}', detail.name)} note={t('It starts with the same checks. You set its limits in the next step.')} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField label={t('Name')} value={name} placeholder={`${detail.name}-strict`} onChange={(event) => setName(event.target.value.toLowerCase())} hint={t('Small letters, numbers and “-”.')} error={save.error?.message} />
        {projects.length > 1 && (
          <SelectField label={t('Project')} value={project} onChange={(event) => setProject(event.target.value)}>
            {projects.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </SelectField>
        )}
        <WindowFoot onCancel={onClose}>
          <Button type="submit" variant="primary" busy={save.isPending} disabled={!/^[a-z0-9][a-z0-9-]*$/.test(name.trim())}>
            {t('Start the draft')}
          </Button>
        </WindowFoot>
      </form>
    </Modal>
  );
}
