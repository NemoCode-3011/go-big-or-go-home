
import { useId } from 'react';
import type { ComponentProps } from 'react';

type SelectFieldProps = ComponentProps<'select'> & {
  label: string;
  error?: string;
};

export default function SelectField({ label, error, id, children, className = '', ...props }: SelectFieldProps) {
  const autoId = useId();
  const selectId = id ?? autoId;
  return (
    <div className={className}>
      <label htmlFor={selectId} className="block text-sm font-semibold">{label}</label>
      <select
        id={selectId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${selectId}-error` : undefined}
        className={`mt-1.5 h-13 w-full rounded-xl border bg-white px-4 outline-none focus:border-navy ${error ? 'border-error' : 'border-line'}`}
        {...props}
      >
        {children}
      </select>
      {error && <p id={`${selectId}-error`} className="mt-1.5 text-sm text-error">{error}</p>}
    </div>
  );
}