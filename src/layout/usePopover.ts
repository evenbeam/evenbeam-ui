import { useEffect, useRef, useState, type RefObject } from 'react';
import { useLocation } from 'react-router';

export interface Popover<T extends HTMLElement> {
  box: RefObject<T | null>;
  open: boolean;
  setOpen: (open: boolean) => void;
}

/** A panel under a button: a click outside, Escape and a new page close it. */
export function usePopover<T extends HTMLElement = HTMLDivElement>(): Popover<T> {
  const [open, setOpen] = useState(false);
  const box = useRef<T>(null);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: MouseEvent) => !box.current?.contains(event.target as Node) && setOpen(false);
    const escape = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  return { box, open, setOpen };
}
