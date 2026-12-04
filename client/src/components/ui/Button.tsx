import type { ComponentProps } from 'react';
import { Loader2 } from 'lucide-react';

// ComponentProps<'button'> = every normal <button> prop (onClick, type, disabled…),
// plus my own two. So <Button> works anywhere a <button> would.
type ButtonProps = ComponentProps<'button'> & {
  variant?: 'primary' | 'secondary';
  loading?: boolean;
};

const VARIANTS = {
  primary: 'bg-sky text-navy',
  secondary: 'border border-navy text-navy hover:bg-navy hover:text-ice',
};

export default function Button({
  variant = 'primary',
  loading = false,
  disabled,
  className = '',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${VARIANTS[variant]} ${className}`}
      {...props}
    >
      {loading && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}