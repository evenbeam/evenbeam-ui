import { Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAsset, useAssets, useSuite, useSuites } from '../api/queries';
import type { ImportDetail } from '../api/types';
import { Button, SelectField, TextField } from '../components/ui';
import { t } from '../i18n';
import { RecordPath } from './recordPath';

export interface FieldMatch {
  target: string;
  path: string;
}

interface MatchFieldsProps {
  detail: ImportDetail;
  matches: FieldMatch[];
  onChange: (matches: FieldMatch[]) => void;
}

/** Where each field of the dataset comes from in a record, with the value of the first record. */
export function MatchFields({ detail, matches, onChange }: MatchFieldsProps) {
  const suites = useSuites();
  const datasets = (useAssets('dataset').data ?? []).filter((item) => item.project === detail.project);
  const [source, setSource] = useState('');
  const [kind, name] = source.split(/:(.*)/);
  const suite = useSuite(kind === 'suite' ? name : null).data?.suite.dataset;
  const dataset = useAsset(kind === 'dataset' ? Number(name) : null).data;
  const fields = kind === 'suite' ? suite && [...(suite.fields ?? []), ...(suite.expected_field ? [suite.expected_field] : [])] : dataset?.latest?.fields;
  const wanted = fields?.join('|');
  // A chosen dataset gives the names of the fields. What is matched already stays.
  useEffect(() => {
    if (wanted === undefined) return;
    onChange(wanted.split('|').map((target) => ({ target, path: matches.find((match) => match.target === target)?.path ?? '' })));
    // Only a new choice changes the fields, not each click in the list below.
  }, [wanted]);
  const set = (index: number, change: Partial<FieldMatch>) => onChange(matches.map((match, at) => (at === index ? { ...match, ...change } : match)));
  const first = detail.samples[0];
  return (
    <>
      <SelectField label={t('Take the field names of (optional)')} value={source} onChange={(event) => setSource(event.target.value)}>
        <option value="">{t('I write them myself')}</option>
        {datasets.map((item) => (
          <option key={item.id} value={`dataset:${item.id}`}>
            {t('dataset')} {item.name}
          </option>
        ))}
        {suites.data?.map((item) => (
          <option key={item} value={`suite:${item}`}>
            {t('suite')} {item}
          </option>
        ))}
      </SelectField>
      {matches.map((match, index) => (
        <div key={index} className="grid items-start gap-3 rounded-xl bg-well p-4 sm:grid-cols-[1fr_1.4fr_auto]">
          <TextField label={t('Dataset field')} required value={match.target} onChange={(event) => set(index, { target: event.target.value })} />
          <SelectField
            label={t('comes from')}
            value={match.path}
            onChange={(event) => set(index, { path: event.target.value })}
            hint={match.path && first ? t('First record: {0}', RecordPath.text(RecordPath.value(first, match.path)).slice(0, 160) || t('empty')) : undefined}
          >
            <option value="">{t('Choose…')}</option>
            {detail.paths.map((path) => (
              <option key={path} value={path}>
                {path}
              </option>
            ))}
          </SelectField>
          <Button variant="ghost" className="sm:mt-6" aria-label={t('Remove {0}', match.target || t('field'))} onClick={() => onChange(matches.filter((_, at) => at !== index))}>
            <X aria-hidden className="size-4" />
          </Button>
        </div>
      ))}
      <div>
        <Button onClick={() => onChange([...matches, { target: '', path: '' }])}>
          <Plus aria-hidden className="size-4" /> {t('Add a field')}
        </Button>
      </div>
    </>
  );
}
