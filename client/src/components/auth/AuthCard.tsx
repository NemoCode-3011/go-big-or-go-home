import type { ReactNode } from 'react';

type AuthCardProps = {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
};

// The shared frame for login, register and the password pages
export default function AuthCard({ title, subtitle, children, footer }: AuthCardProps) {
  return (
    <div className="container-page flex justify-center py-12 lg:py-20">
      <div className="w-full max-w-md">
        <h1 className="font-display text-section font-black uppercase italic">{title}</h1>
        {subtitle && <p className="mt-2 text-muted">{subtitle}</p>}
        <div className="mt-8 rounded-card bg-white p-6 shadow-card sm:p-8">{children}</div>
        {footer && <p className="mt-6 text-center text-sm">{footer}</p>}
      </div>
    </div>
  );
}