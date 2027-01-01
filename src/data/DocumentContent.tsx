import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { Button, ErrorState, Pager, SearchBox, Spinner } from '../components/ui';
import { t } from '../i18n';
import { useDebounced } from '../studio/useDebounced';
import { useDocumentText } from './api';
import { FoundText } from './FoundText';

const PAGE = 4000;

/** The text of a document as the search of an agent reads it, in pages. */
export function DocumentContent({ id, number }: { id: number; number: number }) {
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const [place, setPlace] = useState(-1);
  const find = useDebounced(search.trim(), 300);
  const text = useDocumentText(id, number, { offset, limit: PAGE, find });
  const places = text.data?.places ?? [];
  const show = (next: number) => {
    const index = (next + places.length) % places.length;
    setPlace(index);
    setOffset(Math.floor(places[index] / PAGE) * PAGE);
  };
  if (text.error) return <ErrorState error={text.error} />;
  if (!text.data) return <Spinner label={t('Reading the document')} />;
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox
          label={t('Find in the text')}
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPlace(-1);
          }}
        />
        {find && (
          <span className="flex items-center gap-2 text-[13px] text-ink-muted">
            <span role="status">{places.length === 0 ? t('The text does not have these words.') : place < 0 ? t('{0} places', places.length) : t('{0} of {1}', place + 1, places.length)}</span>
            {places.length > 0 && (
              <>
                <Button size="sm" aria-label={t('Previous place')} onClick={() => show(Math.max(place, 0) - 1)}>
                  <ChevronUp aria-hidden className="size-4" />
                </Button>
                <Button size="sm" aria-label={t('Next place')} onClick={() => show(place + 1)}>
                  <ChevronDown aria-hidden className="size-4" />
                </Button>
              </>
            )}
          </span>
        )}
      </div>
      {text.data.characters === 0 ? (
        <p className="text-sm text-warn">{t('The document has no text that can be read. A scanned page is a picture, and the search finds nothing in it.')}</p>
      ) : (
        <FoundText text={text.data.text} offset={text.data.offset} places={places} length={find.length} now={places[place]} />
      )}
      <Pager offset={offset} limit={PAGE} total={text.data.characters} onChange={setOffset} />
    </>
  );
}
