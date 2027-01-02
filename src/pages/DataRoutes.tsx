import { Navigate, useParams, useSearchParams } from 'react-router';
import { AssetPage } from './AssetPage';
import { NewAssetPage } from './NewAssetPage';

// The key: another dataset starts with its own tab, search and form.

export function DatasetRoute() {
  return <AssetPage key={useParams().id} kind="dataset" />;
}

export function DocumentRoute() {
  return <AssetPage key={useParams().id} kind="corpus" />;
}

/** The rows open for writing on the page of the dataset since v1.1. */
export function EditRowsRoute() {
  const { id } = useParams();
  const [params] = useSearchParams();
  return <Navigate to={`/datasets/${id}?${params}`} replace />;
}

export function NewDatasetRoute() {
  return <NewAssetPage key={useParams().id ?? 'new'} kind="dataset" />;
}

export function NewDocumentRoute() {
  return <NewAssetPage key={useParams().id ?? 'new'} kind="corpus" />;
}
