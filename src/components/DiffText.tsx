import { WordDiff } from './WordDiff';
import { t } from '../i18n';
import { cn } from '../lib/utils';

/** One side of a comparison: the whole text, with the words that the other side does not have. */
export function DiffText({ text, other, side }: { text: string; other: string; side: 'a' | 'b' }) {
  return (
    <div className="max-h-96 min-w-52 overflow-y-auto font-mono text-xs leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere] text-ink">
      {WordDiff.parts(text, other).map((part, index) =>
        part.changed ? (
          <mark key={index} className={cn('rounded-[3px] px-0.5 text-strong', side === 'a' ? 'bg-fail-bg' : 'bg-pass-bg')}>
            {part.text}
          </mark>
        ) : (
          part.text
        ),
      )}
      {text === '' && <span className="text-ink-muted">{t('empty')}</span>}
    </div>
  );
}
