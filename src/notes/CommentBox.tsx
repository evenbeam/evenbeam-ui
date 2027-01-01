import { useLayoutEffect, useRef, useState, type KeyboardEvent, type SyntheticEvent } from 'react';
import { useProjectMembers } from '../api/queries';
import { useAccess } from '../auth/session';
import { TextAreaField } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { Avatar } from './Avatar';
import { Talks } from './Talks';

interface CommentBoxProps {
  label: string;
  /** The people of this project can be named with @. */
  project: string;
  value: string;
  onChange: (value: string) => void;
  onSend: (event: SyntheticEvent) => void;
  onCancel?: () => void;
}

/** Ctrl+Enter sends, Escape cancels, @ opens the list of people. */
export function CommentBox({ label, project, value, onChange, onSend, onCancel }: CommentBoxProps) {
  const box = useRef<HTMLDivElement>(null);
  const moveTo = useRef<number | null>(null);
  const [cursor, setCursor] = useState(value.length);
  const [at, setAt] = useState(0);
  // The list stays closed after Escape until the text changes.
  const [closed, setClosed] = useState(false);
  const typed = Talks.typed(value.slice(0, cursor));
  const members = useProjectMembers(project, typed !== null).data ?? [];
  const me = useAccess()?.username;
  const people = typed === null || closed ? [] : Talks.people(members, typed, me);
  // The cursor moves together with the new text, so the next letter is in its place.
  useLayoutEffect(() => {
    if (moveTo.current === null) return;
    const area = box.current?.querySelector('textarea');
    area?.focus();
    area?.setSelectionRange(moveTo.current, moveTo.current);
    moveTo.current = null;
  }, [value]);
  const choose = (username: string) => {
    const start = cursor - (typed?.length ?? 0);
    onChange(`${value.slice(0, start)}${username} ${value.slice(cursor)}`);
    const next = start + username.length + 1;
    setCursor(next);
    moveTo.current = next;
  };
  const keys = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const sends = event.key === 'Enter' && (event.ctrlKey || event.metaKey);
    if (people.length > 0 && !sends) {
      const person = people[Math.min(at, people.length - 1)];
      const move = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      if (move) setAt((at + move + people.length) % people.length);
      else if (event.key === 'Enter' || event.key === 'Tab') choose(person.username);
      else if (event.key === 'Escape') setClosed(true);
      else return;
      event.preventDefault();
      event.nativeEvent.stopPropagation();
      return;
    }
    if (event.key === 'Escape') onCancel?.();
    if (sends && value.trim()) onSend(event);
  };
  return (
    <div ref={box} className="flex flex-col gap-2">
      <TextAreaField
        label={label}
        hint={t('Ctrl+Enter sends. @ names a person.')}
        rows={2}
        maxLength={5000}
        value={value}
        onChange={(event) => {
          setCursor(event.target.selectionStart);
          setAt(0);
          setClosed(false);
          onChange(event.target.value);
        }}
        onSelect={(event) => setCursor(event.currentTarget.selectionStart)}
        onKeyDown={keys}
        autoFocus={Boolean(onCancel)}
      />
      {people.length > 0 && (
        <ul role="listbox" aria-label={t('People of the project')} className="w-full max-w-72 overflow-hidden rounded-xl border border-line-strong bg-surface">
          {people.map((person, index) => (
            <li
              key={person.username}
              role="option"
              aria-selected={index === at}
              // The text box must not lose the focus.
              onMouseDown={(event) => {
                event.preventDefault();
                choose(person.username);
              }}
              className={cn('flex min-h-10 cursor-pointer items-center gap-2.5 px-3 text-[13px] hover:bg-raised', index === at && 'bg-raised')}
            >
              <Avatar name={person.username} small />
              <b className="font-semibold text-strong">{person.username}</b>
              <span className="text-xs text-ink-muted">{t(person.role)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
