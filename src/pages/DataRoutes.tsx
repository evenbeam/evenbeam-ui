import { useParams } from 'react-router';
import { AssetPage } from './AssetPage';
import { NewAssetPage } from './NewAssetPage';

// The key: another dataset starts with its own tab, search and form.

export function DatasetRoute() {
  return <AssetPage key={useParams().id} kind="dataset" />;
}

export function DocumentRoute() {
  return <AssetPage key={useParams().id} kind="corpus" />;
}

export function NewDatasetRoute() {
  return <NewAssetPage key={useParams().id ?? 'new'} kind="dataset" />;
}

export function NewDocumentRoute() {
  return <NewAssetPage key={useParams().id ?? 'new'} kind="corpus" />;
}
