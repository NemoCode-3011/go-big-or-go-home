import type { ReactNode } from 'react';

type SuccessMessageProps = {
  title: string;
  children: ReactNode;
};

export default function SuccessMessage({ title, children }: SuccessMessageProps) {
  const line = 'animate-draw [stroke-dasharray:1] [stroke-dashoffset:1]';
  return (
    <div role="status" className="text-center">
      <svg viewBox="0 0 52 52" aria-hidden="true" className="mx-auto size-16 text-success">
        <circle cx="26" cy="26" r="24" fill="none" stroke="currentColor" strokeWidth="3" pathLength={1} className={line} />
        <path
          d="M15 27l7 7 15-16"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          className={`${line} [animation-delay:0.45s]`}
        />
      </svg>
      <p className="mt-4 text-title font-semibold">{title}</p>
      <div className="mt-2 text-muted">{children}</div>
    </div>
  );
}