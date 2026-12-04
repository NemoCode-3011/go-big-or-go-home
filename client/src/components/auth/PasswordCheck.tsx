import { Check } from 'lucide-react';

type PasswordCheckProps = { password: string };

// Live feedback while typing.
export default function PasswordCheck({ password }: PasswordCheckProps) {
  const ok = password.length >= 8;
  return (
    <p className={`mt-2 flex items-center gap-2 text-sm transition-colors ${ok ? 'text-success' : 'text-muted'}`}>
      <span
        className={`grid size-5 place-items-center rounded-full border transition-all duration-300 ${
          ok ? 'scale-110 border-success bg-success text-white' : 'border-line'
        }`}
      >
        {ok && <Check size={12} strokeWidth={3} />}
      </span>
      At least 8 characters
    </p>
  );
}