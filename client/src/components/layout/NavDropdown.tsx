import { useId, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import type { NavItem } from '@/hooks/useNavMenus';

type NavDropdownProps = { label: string; to: string; items: NavItem[] };

export default function NavDropdown({ label, to, items }: NavDropdownProps) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLLIElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const panelId = useId(); // a unique id so the button can point at its own menu
  const { pathname, search } = useLocation();

  // Picking a link changes the page, so close the menu then.
  // Done while rendering (React's "store the previous value" pattern) instead of in an effect,
  // so there's no extra render with the old menu still open.
  const page = pathname + search;
  const [lastPage, setLastPage] = useState(page);
  if (page !== lastPage) {
    setLastPage(page);
    setOpen(false);
  }

  // A short delay before closing, so moving the mouse from the link down into the
  // menu doesn't snap it shut as you cross the small gap between them
  const show = () => {
    window.clearTimeout(closeTimer.current);
    setOpen(true);
  };
  const hideSoon = () => {
    closeTimer.current = window.setTimeout(() => setOpen(false), 140);
  };

  return (
    <li
      ref={wrap}
      className="relative"
      onPointerEnter={(e) => e.pointerType === 'mouse' && show()}
      onPointerLeave={(e) => e.pointerType === 'mouse' && hideSoon()}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          setOpen(false);
          wrap.current?.querySelector('button')?.focus(); // put focus back where the user was
        }
      }}
      // Tabbing out of the whole dropdown closes it
      onBlur={(e) => {
        if (!wrap.current?.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <div className="flex items-center gap-0.5">
        <NavLink
          to={to}
                    className={({ isActive }) => `py-2 whitespace-nowrap decoration-2 underline-offset-8 hover:underline ${isActive ? 'underline' : ''}`}
        >
          {label}
        </NavLink>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={`${label} menu`}
          onClick={() => setOpen((o) => !o)}
          className="grid size-7 place-items-center rounded-full hover:bg-navy/5"
        >
          <ChevronDown size={16} className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* invisible (not just transparent) when closed, so its links can't be tabbed to */}
      <div
        id={panelId}
        className={`absolute top-full left-1/2 z-50 -translate-x-1/2 pt-3 transition duration-200 ${
          open ? 'visible translate-y-0 opacity-100' : 'invisible -translate-y-1 opacity-0'
        }`}
      >
        <ul className="min-w-56 rounded-2xl border border-line bg-white p-2 text-[15px] font-medium shadow-lift">
          {items.map((item, i) => (
            <li key={item.to}>
              <Link
                to={item.to}
                className={`block rounded-xl px-4 py-2.5 whitespace-nowrap hover:bg-surface ${i === 0 ? 'font-semibold' : ''}`}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </li>
  );
}