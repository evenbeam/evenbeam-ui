import { Link } from 'react-router';
import { useAssets } from '../api/queries';
import type { AssetRecord } from '../api/types';
import { SelectField } from '../components/ui';
import { AssetOptions } from '../data/AssetOptions';
import { t } from '../i18n';

const SHA = /^[0-9a-f]{64}$/;

/** A gate reads the official version of a corpus, else the newest one. */
const nameOf = (item: AssetRecord) => `${item.name} v${item.official ?? item.latest?.number ?? 1}`;

/** "rules v3" for a corpus by its name or by the sha256 of its newest version. */
export function useCorpusName(ref: string, project: string): string {
  const corpora = useAssets('corpus', project).data ?? [];
  const found = corpora.find((item) => item.name === ref || item.latest?.sha256 === ref);
  if (found) return nameOf(found);
  return SHA.test(ref) ? t('version {0}', ref.slice(0, 8)) : ref;
}

/** The documents of a search step. A name follows new versions of the corpus, and a gate tests them before they go live. */
export function CorpusField({ project, value, onChange }: { project: string; value: string; onChange: (ref: string) => void }) {
  const corpora = useAssets('corpus', project);
  const name = useCorpusName(value, project);
  if (corpora.data?.length === 0) {
    return (
      <p className="text-sm text-ink-soft">
        {t('The project has no documents yet.')}{' '}
        <Link to="/documents/new" className="text-link hover:underline">
          {t('Upload a document')}
        </Link>
      </p>
    );
  }
  const known = corpora.data?.some((item) => item.name === value);
  return (
    <SelectField search label={t('Documents')} value={value} onChange={(event) => onChange(event.target.value)} hint={t('A new version of the documents goes live after a gate has passed with it.')}>
      <option value="">{t('Choose…')}</option>
      {value && !known && <option value={value}>{name}</option>}
      {corpora.data && <AssetOptions assets={corpora.data} keyOf={(item) => item.name} versions />}
    </SelectField>
  );
}
