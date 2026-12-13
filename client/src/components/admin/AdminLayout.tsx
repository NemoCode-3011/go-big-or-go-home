import { useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  AlertTriangle,
  Boxes,
  Gamepad2,
  LayoutDashboard,
  Mail,
  Megaphone,
  Menu,
  Package,
  Percent,
  Store,
  Users,
  X,
  Layers,
  MessageSquare,
  Undo2,
  Star,
  type LucideIcon,
} from "lucide-react";
import Logo from "@/components/layout/Logo";
import { useAdminMe, useCan } from "@/hooks/useAdmin";
import type { Permission } from "@/types/admin";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { apiPost } from "@/lib/api";
import CountBadge from "@/components/ui/CountBadge";
import { useAdminBadges, type AdminBadges } from "@/hooks/useAdminBadges";

type NavItem = {
  to: string;
  label: string;
  icon: LucideIcon;
  permission: Permission;
  soon?: boolean;
  end?: boolean;
  badge?: keyof AdminBadges; // which sidebar count to show beside it
};

// The admin's sections. Each one is only shown to roles that have its permission.
type NavGroup = { label: string; items: NavItem[] };

// Grouped so the sidebar reads in sections: running the shop, selling, and admin
const NAV: NavGroup[] = [
  {
    label: 'Store',
    items: [
      { to: '/admin', label: 'Overview', icon: LayoutDashboard, permission: 'overview.view', end: true },
      { to: '/admin/orders', label: 'Orders', icon: Package, permission: 'orders.view', badge: 'toShip' },
      { to: '/admin/problems', label: 'Problems', icon: MessageSquare, permission: 'orders.view', badge: 'problems' },
      { to: '/admin/returns', label: 'Returns', icon: Undo2, permission: 'orders.view', badge: 'returns' },
      { to: '/admin/reviews', label: 'Reviews', icon: Star, permission: 'reviews.moderate', badge: 'reviews' },
      { to: '/admin/products', label: 'Products', icon: Gamepad2, permission: 'products.view' },
      { to: '/admin/inventory', label: 'Inventory', icon: Boxes, permission: 'inventory.write' },
    ],
  },
  {
    label: 'Marketing',
    items: [
      { to: '/admin/promotions', label: 'Promotions', icon: Percent, permission: 'promotions.write' },
      { to: '/admin/campaigns', label: 'Campaigns', icon: Megaphone, permission: 'campaigns.write' },
      { to: '/admin/collections', label: 'Collections', icon: Layers, permission: 'campaigns.write' },
      { to: '/admin/newsletter', label: 'Newsletter', icon: Mail, permission: 'newsletter.view' },

    ],
  },
  {
    label: 'Admin',
    items: [
      { to: '/admin/payments', label: 'Payment issues', icon: AlertTriangle, permission: 'payments.view', badge: 'paymentIssues' },
      { to: '/admin/team', label: 'Team', icon: Users, permission: 'team.manage' },
    ],
  },
];

const ROLE_LABEL = {
  owner: "Owner",
  manager: "Manager",
  support: "Support",
} as const;

export default function AdminLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const { data: me } = useAdminMe();
  const can = useCan();
  const { data: badges } = useAdminBadges();
  // inside AdminLayout()
  const qc = useQueryClient();
  const navigate = useNavigate();
  const signOut = async () => {
    await apiPost("/auth/logout", {});
    qc.clear(); // drop every cached admin screen, so nothing shows for the next person
    navigate("/admin/login", { replace: true });
  };

  // Close the mobile menu when the page changes
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setMenuOpen(false);
  }

    // Only the sections this role can use; a group with nothing left is hidden entirely
  const groups = NAV.map((g) => ({ ...g, items: g.items.filter((item) => can(item.permission)) })).filter((g) => g.items.length);

  const nav = (
   <nav aria-label="Admin" className="scroll-dark flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto pr-1">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="mb-2 px-3 font-mono text-[11px] tracking-[.14em] text-ice/45 uppercase">{group.label}</p>
          <ul className="flex flex-col gap-1.5">
            {group.items.map(({ to, label, icon: Icon, soon, end, badge }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold transition ${
                      isActive ? 'bg-ice text-navy' : 'text-ice/75 hover:bg-ice/10 hover:text-ice'
                    }`
                  }
                >
                  <Icon size={19} strokeWidth={1.9} />
                  <span className="flex-1">{label}</span>
                  {badge && <CountBadge count={badges?.[badge] ?? 0} label="waiting" />}
                  {soon && <span className="rounded-full bg-ice/10 px-2 py-0.5 text-[10px] tracking-wide text-ice/60 uppercase">Soon</span>}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );

  const footer = (
    <div className="mt-6 shrink-0 border-t border-ice/10 pt-4 text-sm">
      {me && (
        <p className="px-3 text-ice/60">
          Signed in as{" "}
          <span className="font-semibold text-ice">{ROLE_LABEL[me.role]}</span>
        </p>
      )}
      <Link
        to="/"
        className="mt-2 flex h-11 items-center gap-3 rounded-xl px-3 font-semibold text-ice/75 hover:bg-ice/10 hover:text-ice"
      >
        <Store size={19} /> View store
      </Link>
      <button
        type="button"
        onClick={signOut}
        className="flex h-11 w-full items-center gap-3 rounded-xl px-3 font-semibold text-ice/75 hover:bg-ice/10 hover:text-ice"
      >
        <LogOut size={19} /> Sign out
      </button>
    </div>
  );

  return (
    <div className="min-h-svh bg-[#f4f8fc]">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[260px] flex-col bg-navy p-5 lg:flex">
        <div className="mb-6 shrink-0 px-1">
          <Logo onDark />
        </div>
        {nav}
        {footer}
      </aside>

      {/* Phone top bar */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between bg-navy px-4 lg:hidden">
        <Logo onDark />
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Open admin menu"
          className="grid size-11 place-items-center rounded-full text-ice hover:bg-ice/10"
        >
          <Menu size={24} />
        </button>
      </header>

      {/* Phone menu: slides in from the left */}
      <div
        className={`fixed inset-0 z-40 lg:hidden ${menuOpen ? "" : "pointer-events-none"}`}
        aria-hidden={!menuOpen}
      >
        <div
          onClick={() => setMenuOpen(false)}
          className={`absolute inset-0 bg-navy/60 transition-opacity ${menuOpen ? "opacity-100" : "opacity-0"}`}
        />
        <aside
          inert={!menuOpen}
          className={`absolute inset-y-0 left-0 flex w-72 flex-col bg-navy p-5 transition-transform duration-300 ${menuOpen ? "translate-x-0" : "-translate-x-full"}`}
        >
          <div className="mb-6 shrink-0 flex items-center justify-between">
            <Logo onDark />
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close admin menu"
              className="grid size-11 place-items-center rounded-full text-ice hover:bg-ice/10"
            >
              <X size={24} />
            </button>
          </div>
          {nav}
          {footer}
        </aside>
      </div>

      <main className="min-w-0 px-4 py-6 sm:px-8 lg:ml-[260px] lg:py-10">
        <Outlet />
      </main>
    </div>
  );
}

// Shared page header for every admin screen
export function AdminTitle({
  title,
  intro,
}: {
  title: string;
  intro?: string;
}) {
  return (
    <header className="mb-8">
      <h1 className="font-display text-[40px] leading-[.9] uppercase sm:text-[52px]">
        {title}
      </h1>
      {intro && <p className="mt-2 text-muted">{intro}</p>}
    </header>
  );
}
