import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { keys } from '../api/queries';
import type { AssetKind, AssetRows, DatasetFields, DocumentPieces, DocumentText, FieldRule, FileCheck, PieceQuestion } from '../api/types';
import type { Row } from './Rows';

/** The most rows that the server gives in one answer. */
const PART = 1000;

/** Every row of a dataset version. A version never changes, so it loads one time. */
export function useRows(id: number, number: number | null) {
  return useQuery({
    queryKey: [...keys.assetRows(id, number ?? 0), 'all'],
    enabled: number !== null,
    staleTime: Infinity,
    queryFn: async (): Promise<Row[]> => {
      const part = async (offset: number): Promise<AssetRows> =>
        (await api.GET('/api/v1/assets/{asset_id}/versions/{number}/rows', { params: { path: { asset_id: id, number: number ?? 0 }, query: { limit: PART, offset } } })).data!;
      const first = await part(0);
      const offsets = Array.from({ length: Math.max(0, Math.ceil(first.total / PART) - 1) }, (_, index) => (index + 1) * PART);
      const others = await Promise.all(offsets.map(part));
      return [first, ...others].flatMap((answer) => answer.rows);
    },
  });
}

/** What the server reads in a file. Nothing is saved. */
export function useCheckFile() {
  return useMutation({
    mutationFn: async ({ kind, file, fields = [], rules }: { kind: AssetKind; file: File; fields?: string[]; rules?: FieldRule[] }): Promise<FileCheck> => {
      const form = new FormData();
      form.set('kind', kind);
      for (const field of fields) form.append('fields', field);
      if (rules) form.set('rules', JSON.stringify({ rules }));
      form.set('file', file);
      return (await api.POST('/api/v1/assets/check', { body: {} as never, bodySerializer: () => form })).data!;
    },
  });
}

/** A part of the text of a document, and where the searched words are. */
export function useDocumentText(id: number, number: number, { offset, limit, find }: { offset: number; limit: number; find: string }) {
  return useQuery({
    queryKey: ['assets', 'detail', id, 'text', number, offset, limit, find],
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<DocumentText> =>
      (await api.POST('/api/v1/assets/{asset_id}/versions/{number}/text', { params: { path: { asset_id: id, number } }, body: { offset, limit, find } })).data!,
  });
}

/** The pieces that an agent would get for a question. */
export function usePieces(id: number, number: number) {
  return useMutation({
    mutationFn: async (body: PieceQuestion): Promise<DocumentPieces> =>
      (await api.POST('/api/v1/assets/{asset_id}/versions/{number}/pieces', { params: { path: { asset_id: id, number } }, body })).data!,
  });
}

const fieldsKey = (id: number) => ['assets', 'detail', id, 'fields'];

/** The rules of a dataset, checked against its newest rows. */
export function useFields(id: number, enabled = true) {
  return useQuery({
    enabled,
    queryKey: fieldsKey(id),
    queryFn: async (): Promise<DatasetFields> => (await api.GET('/api/v1/assets/{asset_id}/fields', { params: { path: { asset_id: id } } })).data!,
  });
}

/** How the rows fit rules that are not saved yet. */
export function useTryFields(id: number, rules: FieldRule[]) {
  return useQuery({
    queryKey: [...fieldsKey(id), 'try', rules],
    placeholderData: keepPreviousData,
    retry: false,
    gcTime: 0,
    queryFn: async (): Promise<DatasetFields> => (await api.POST('/api/v1/assets/{asset_id}/fields/try', { params: { path: { asset_id: id } }, body: { rules } })).data!,
  });
}

export function useSetFields(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (rules: FieldRule[]): Promise<DatasetFields> => (await api.PUT('/api/v1/assets/{asset_id}/fields', { params: { path: { asset_id: id } }, body: { rules } })).data!,
    onSuccess: (fields) => queryClient.setQueryData(fieldsKey(id), fields),
  });
}
