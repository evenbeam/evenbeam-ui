import { Upload } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useCreateAsset, useSuites } from '../api/queries';
import type { AssetDetail, AssetKind } from '../api/types';
import { WritesTo } from '../projects/WritesTo';
import { Button, Card, CardHeader, ErrorState, FileField, SelectField, TextField, useToast } from '../components/ui';
import { t } from '../i18n';

const ACCEPT: Record<AssetKind, string> = {
  dataset: '.jsonl,.csv',
  corpus: '.pdf,.docx,.txt',
};

interface UploadFormProps {
  kind: AssetKind;
  onCreated: (asset: AssetDetail) => void;
  /** The agent that gets the questions: its gate says which fields a row needs. */
  agent?: { slug: string; fields: string[] };
}

/** Uploads a new dataset (JSONL) or corpus (PDF/TXT) as version 1. */
export function UploadForm({ kind, onCreated, agent }: UploadFormProps) {
  const toast = useToast();
  const create = useCreateAsset();
  const suites = useSuites();
  const [name, setName] = useState('');
  const [suite, setSuite] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!file) return;
    create.mutate(
      { kind, name, file, suite: agent ? undefined : suite || undefined, fields: agent?.fields },
      {
        onSuccess: (asset) => {
          toast(t('{0} v1 uploaded.', asset.name), 'success');
          setName('');
          setFile(null);
          onCreated(asset);
        },
      },
    );
  };
  return (
    <Card>
      <CardHeader title={agent ? t('Questions for {0}', agent.slug) : kind === 'dataset' ? t('Upload a dataset') : t('Upload a corpus')} actions={<WritesTo />} />
      <form onSubmit={submit} className="grid gap-4 p-4 sm:grid-cols-3">
        <TextField label={t('Name')} required value={name} onChange={(event) => setName(event.target.value)} hint={t('e.g. refund-golden')} />
        <FileField
          label={t('File')}
          accept={ACCEPT[kind]}
          file={file}
          onFile={setFile}
          hint={kind === 'dataset' ? t('CSV with the field names in the first line, or JSONL. UTF-8, at most 10 MB.') : t('PDF, Word (.docx) or plain text, at most 10 MB.')}
        />
        {agent && <p className="text-xs text-ink-muted sm:pt-7">{t('Each row needs {0}. After the upload you go back to {1}.', agent.fields.join(', '), agent.slug)}</p>}
        {kind === 'dataset' && !agent && (
          <SelectField
            label={t('Check for suite (optional)')}
            value={suite}
            onChange={(event) => setSuite(event.target.value)}
            hint={suite ? t('Every row must have the fields of this suite.') : t('Without a check, a missing field shows only when an agent takes the file.')}
          >
            <option value="">{t('(no check)')}</option>
            {suites.data?.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </SelectField>
        )}
        <div className="sm:col-span-3">
          {create.error && <ErrorState error={create.error} />}
          <Button type="submit" variant="primary" busy={create.isPending} disabled={!name.trim() || !file}>
            <Upload aria-hidden className="size-4" /> {t('Upload')}
          </Button>
        </div>
      </form>
    </Card>
  );
}
