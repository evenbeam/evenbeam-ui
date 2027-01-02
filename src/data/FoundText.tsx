import { Fragment } from 'react';
import { cn } from '../lib/utils';

interface FoundTextProps {
  text: string;
  /** Where the part starts in the whole document. */
  offset: number;
  /** Where the searched words start in the whole document. */
  places: number[];
  length: number;
  /** The place that the user looks at. */
  now?: number;
}

/** A part of a document with the searched words marked. */
export function FoundText({ text, offset, places, length, now }: FoundTextProps) {
  const here = places.map((place) => place - offset).filter((start) => start >= 0 && start < text.length);
  let end = 0;
  return (
    <div className="max-h-[32rem] overflow-y-auto rounded-xl bg-well p-5 text-sm leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap text-ink">
      {here.map((start) => {
        const before = text.slice(end, start);
        end = start + length;
        const looked = start + offset === now;
        return (
          <Fragment key={start}>
            {before}
            <mark ref={looked ? (mark) => mark?.scrollIntoView?.({ block: 'center' }) : undefined} className={cn('rounded-[3px] px-0.5', looked ? 'bg-primary-500 text-[#1e1b4b]' : 'bg-amber-soft text-strong')}>
              {text.slice(start, end)}
            </mark>
          </Fragment>
        );
      })}
      {text.slice(end)}
    </div>
  );
}
