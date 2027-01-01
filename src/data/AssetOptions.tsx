import type { AssetRecord } from '../api/types';
import { t } from '../i18n';
import { formatAgo } from '../lib/format';

/** Datasets or documents as options: the ones that an agent uses, then the rest. */
export function AssetOptions({ assets, keyOf = (asset) => asset.id, versions = false }: { assets: AssetRecord[]; keyOf?: (asset: AssetRecord) => string | number; /** Names the version that a gate reads. */ versions?: boolean }) {
  const used = assets.filter((asset) => asset.latest?.used_by?.length);
  const groups: [string, AssetRecord[]][] = [
    [t('Used by an agent'), used],
    [t('Not used yet'), assets.filter((asset) => !used.includes(asset))],
  ];
  return groups.map(
    ([label, list]) =>
      list.length > 0 && (
        <optgroup key={label} label={label}>
          {list.map((asset) => (
            <option key={asset.id} value={keyOf(asset)} data-line={lineOf(asset)}>
              {versions ? `${asset.name} v${asset.official ?? asset.latest?.number ?? 1}` : asset.name}
            </option>
          ))}
        </optgroup>
      ),
  );
}

function lineOf({ kind, latest, description }: AssetRecord): string {
  return [kind === 'dataset' && latest && t('{0} rows', latest.rows ?? 0), latest?.used_by?.join(', '), latest && formatAgo(latest.created_at), description].filter(Boolean).join(' · ');
}
