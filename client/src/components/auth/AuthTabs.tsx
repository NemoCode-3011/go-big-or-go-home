import { Link, useLocation } from 'react-router-dom';

type AuthTabsProps = { active: 'login' | 'register' };

const tabClass = 'relative z-10 py-2.5 text-center text-sm font-semibold transition-colors duration-300';

export default function AuthTabs({ active }: AuthTabsProps) {
  const { search } = useLocation(); // keep ?next= when switching tabs

  return (
    <nav aria-label="Account" className="relative mb-7 grid grid-cols-2 rounded-full bg-surface p-1">
      {/* The sliding pill: moves right by its own width when Sign up is active */}
      <span
        aria-hidden="true"
        className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-navy transition-transform duration-300 ease-snap ${
          active === 'register' ? 'translate-x-full' : ''
        }`}
      />
      <Link
        to={`/login${search}`}
        aria-current={active === 'login' ? 'page' : undefined}
        className={`${tabClass} ${active === 'login' ? 'text-ice' : 'text-navy'}`}
      >
        Sign in
      </Link>
      <Link
        to={`/register${search}`}
        aria-current={active === 'register' ? 'page' : undefined}
        className={`${tabClass} ${active === 'register' ? 'text-ice' : 'text-navy'}`}
      >
        Sign up
      </Link>
    </nav>
  );
}