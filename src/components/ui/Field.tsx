import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';
import { Select } from './Select';

const CONTROL =
  'h-9 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink placeholder:text-ink-muted/70 focus:border-primary-400 focus:outline-none';

interface FieldProps {
  label: string;
  hint?: ReactNode;
  error?: string;
}

/** A labelled control: the label, hint and error are tied to the input by id. */
function FieldFrame({ id, label, hint, error, children }: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-ink-soft">
        {label}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-xs text-fail">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextField({ label, hint, error, className, ...rest }: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error}>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={cn(CONTROL, className)}
        {...rest}
      />
    </FieldFrame>
  );
}

export function SelectField({ label, hint, error, className, children, ...rest }: FieldProps & { search?: boolean } & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error}>
      <Select
        label={label}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={cn(CONTROL, className)}
        {...rest}
      >
        {children}
      </Select>
    </FieldFrame>
  );
}

/** A list to choose from inside a table, where the column has the label. */
export function SelectInput({ label, className, ...rest }: { label: string } & SelectHTMLAttributes<HTMLSelectElement>) {
  return <Select label={label} aria-label={label} className={cn(CONTROL, 'h-9 min-w-32 text-[13px]', className)} {...rest} />;
}

export function TextAreaField({ label, hint, error, className, ...rest }: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error}>
      <textarea
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={cn(CONTROL, 'h-auto min-h-24 py-2 font-mono text-xs leading-relaxed', className)}
        {...rest}
      />
    </FieldFrame>
  );
}
