import { Table, Td, Th } from '../components/ui';
import { t } from '../i18n';
import { Rows, type Row } from './Rows';

/** Rows of a dataset as a table, a column for each field. ``indexes`` chooses the rows that show. */
export function RowsTable({ rows, indexes, label }: { rows: Row[]; indexes?: number[]; label: string }) {
  const fields = Rows.fields(rows);
  return (
    <Table aria-label={label}>
      <thead>
        <tr>
          <Th>#</Th>
          {fields.map((field) => (
            <Th key={field}>{field}</Th>
          ))}
        </tr>
      </thead>
      <tbody>
        {(indexes ?? rows.map((_, index) => index)).map((index) => (
          <tr key={index} className="align-top">
            <Td className="font-mono text-xs text-ink-muted">{index + 1}</Td>
            {fields.map((field) => (
              <Td key={field} className="max-w-xl [overflow-wrap:anywhere] whitespace-pre-wrap">
                {Rows.text(rows[index][field]) || <span className="text-ink-muted">{t('empty')}</span>}
              </Td>
            ))}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
