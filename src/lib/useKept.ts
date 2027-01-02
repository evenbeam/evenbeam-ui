import { useEffect, useState } from 'react';

/**
 * State that survives leaving the page: a half-written form is there again
 * when the user comes back in the same tab. ``forget`` clears it after the
 * save. A null key keeps nothing.
 */
export function useKept<T extends object>(key: string | null, initial: T): [T, (change: Partial<T>) => void, () => void] {
  const [value, setValue] = useState<T>(() => ({ ...initial, ...read<T>(key) }));
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (key !== null && touched) window.sessionStorage.setItem(PREFIX + key, JSON.stringify(value));
  }, [key, touched, value]);
  const change = (part: Partial<T>) => {
    setTouched(true);
    setValue((before) => ({ ...before, ...part }));
  };
  const forget = () => {
    if (key !== null) window.sessionStorage.removeItem(PREFIX + key);
    setTouched(false);
  };
  return [value, change, forget];
}

const PREFIX = 'evenbeam.form.';

function read<T>(key: string | null): Partial<T> {
  if (key === null) return {};
  try {
    return JSON.parse(window.sessionStorage.getItem(PREFIX + key) ?? '{}') as Partial<T>;
  } catch {
    return {};
  }
}
