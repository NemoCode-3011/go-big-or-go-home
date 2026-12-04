import { useId } from 'react';
import type { ComponentProps } from 'react';

type TextFieldProps = ComponentProps<'input'> & {
  label: string;
  error?: string;
  hint?: string;
};

// A labelled input with an error message.
export default function TextField({ label, error, hint, id, className = '', ...inputProps }: TextFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-message`;

  return (
    <div className={className}>
      <label htmlFor={inputId} className="block text-sm font-semibold">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? messageId : undefined}
        className={`mt-1.5 h-12 w-full rounded-xl border bg-white px-4 outline-none focus:border-navy ${
          error ? 'border-error' : 'border-line'
        }`}
        {...inputProps}
      />
      {error ? (
        <p id={messageId} className="mt-1.5 text-sm text-error">{error}</p>
      ) : (
        hint && <p id={messageId} className="mt-1.5 text-sm text-muted">{hint}</p>
      )}
    </div>
  );
}