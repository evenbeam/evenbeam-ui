import { Fragment } from 'react';
import { t } from '../i18n';
import { formatPercent } from '../lib/format';
import { cn } from '../lib/utils';
import type { RagRow } from './types';

/** Under this rate a cell has no colour. */
const PALE = 0.5;

/** One cell for each way: the greener, the better. */
export function RagHeat({ rows, best }: { rows: RagRow[]; best: RagRow }) {
  const sizes = [...new Set(rows.map((row) => row.chunk_size))].sort((a, b) => a - b);
  const overlaps = [...new Set(rows.map((row) => row.chunk_overlap))].sort((a, b) => a - b);
  const at = (size: number, overlap: number) => rows.find((row) => row.chunk_size === size && row.chunk_overlap === overlap);
  return (
    <div role="table" aria-label={t('Right answers of each way')} className="overflow-x-auto px-[18px] pb-[18px]">
      <div className="grid items-center gap-2.5 text-center" style={{ gridTemplateColumns: `90px repeat(${sizes.length}, minmax(84px, 1fr))` }}>
        <span />
        {sizes.map((size) => (
          <span key={size} className="text-xs text-ink-muted">
            {t('{0} letters', size)}
          </span>
        ))}
        {overlaps.map((overlap, line) => (
          <Fragment key={overlap}>
            <span className="text-left text-xs text-ink-muted">{t('{0} overlap', overlap)}</span>
            {sizes.map((size, column) => {
              const row = at(size, overlap);
              return (
                <span
                  key={size}
                  title={row && t('{0} letters, {1} overlap', size, overlap)}
                  className={cn('eb-enter rounded-[10px] border py-[18px] text-lg font-semibold text-strong tabular-nums', row === best ? 'border-pass-bar' : 'border-line')}
                  style={{ animationDelay: `${(line * sizes.length + column) * 0.06}s`, background: row && `rgb(74 222 128 / ${Math.max(0.04, (row.quality - PALE) / 1.1).toFixed(2)})` }}
                >
                  {row ? formatPercent(row.quality, 0) : '–'}
                </span>
              );
            })}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
