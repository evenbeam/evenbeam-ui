import { useRef, useState, type KeyboardEvent, type MouseEvent, type SelectHTMLAttributes } from 'react';
import { ChooseWindow } from './ChooseWindow';
import { OptionList } from './OptionList';

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  /** The title of the window. */
  label: string;
  /** Always opens the window: for a list that grows with the work, such as datasets. */
  search?: boolean;
}

/** A select field. A long list opens in a window with a search and groups. */
export function Select({ label, search = false, children, onChange, ...rest }: SelectProps) {
  const field = useRef<HTMLSelectElement>(null);
  const [list, setList] = useState<OptionList | null>(null);
  const open = (event: MouseEvent | KeyboardEvent) => {
    const select = field.current!;
    if (select.disabled || (!search && select.options.length <= OptionList.SHORT)) return;
    event.preventDefault();
    select.focus();
    setList(new OptionList(select));
  };
  const choose = (value: string) => {
    const select = field.current!;
    setList(null);
    if (select.value === value) return;
    // As if the user took it from the native list, so the form sees a normal change.
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  };
  return (
    <>
      <select
        ref={field}
        {...rest}
        onMouseDown={(event) => event.button === 0 && open(event)}
        onKeyDown={(event) => ['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(event.key) && open(event)}
        onChange={(event) => {
          setList(null);
          onChange?.(event);
        }}
      >
        {children}
      </select>
      {list && <ChooseWindow title={label} list={list} value={field.current?.value ?? ''} onChoose={choose} onClose={() => setList(null)} />}
    </>
  );
}
