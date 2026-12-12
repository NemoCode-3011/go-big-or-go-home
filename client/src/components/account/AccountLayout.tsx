import { NavLink, Outlet } from 'react-router-dom';
import { useLogout, useMe } from '@/hooks/useAuth';
import { useAccountNotifications } from '@/hooks/useOrderHelp';
import CountBadge from '@/components/ui/CountBadge';
import { Heart, LayoutGrid, LogOut, MapPin, Package, Settings } from 'lucide-react';

const LINKS = [
  { to: '/account', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/account/orders', label: 'Orders', icon: Package, end: false },
  { to: '/account/addresses', label: 'Addresses', icon: MapPin, end: false },
  { to: '/wishlist', label: 'Wishlist', icon: Heart, end: false },
  { to: '/account/settings', label: 'Settings', icon: Settings, end: false },
];

const item = 'flex shrink-0 items-center gap-3 rounded-full px-4 py-2.5 text-sm font-semibold lg:rounded-xl';

export default function AccountLayout() {
  const logout = useLogout();
  const { data: me } = useMe();

  // Same request as the navbar's, so React Query serves both from one fetch
  const { data: notes } = useAccountNotifications(Boolean(me?.data));
  const unread = notes?.unreadReplies ?? 0;

  return (
    <div className="container-page py-10 lg:py-14">
      <h1 className="font-display text-section font-black uppercase italic">My account</h1>

      <div className="mt-8 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-12">
        {/* Tabs that scroll sideways on phones, a sidebar from 1024px */}
        <nav
          aria-label="Account"
          className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0"
        >
          {LINKS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `${item} ${isActive ? 'bg-navy text-ice' : 'bg-white hover:bg-navy/5 lg:bg-transparent'}`
              }
            >
              <Icon size={18} aria-hidden="true" />
              {label}
              {to === '/account/orders' && <CountBadge count={unread} label="new replies from support" />}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={() => logout.mutate()}
            className={`${item} bg-white text-muted hover:text-navy lg:mt-4 lg:bg-transparent`}
          >
            <LogOut size={18} aria-hidden="true" />
            Sign out
          </button>
        </nav>

        <div className="mt-6 lg:mt-0">
          <Outlet />
        </div>
      </div>
    </div>
  );
}