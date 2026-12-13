import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Heart, Menu, Search, ShoppingBag, User } from "lucide-react";
import { NAV_LINKS } from "@/lib/constants";
import Logo from "./Logo";
import MobileMenu from "./MobileMenu";
import NavDropdown from "./NavDropdown";
import SearchBox from "./SearchBox";
import CurrencySwitcher from "./CurrencySwitcher";
import { useCart } from "@/store/cart";
import { useWishlist } from "@/store/wishlist";
import { useMe } from "@/hooks/useAuth";
import { useNavMenus } from "@/hooks/useNavMenus";
import { useAccountNotifications } from "@/hooks/useOrderHelp";

// Shared classes for the round 44px icon buttons (44px = minimum comfortable tap size).
const iconBtn = "relative grid size-11 place-items-center rounded-full hover:bg-navy/5";

// The little number in the corner of an icon
const cornerCount = "absolute top-1 right-0.5 min-w-4 rounded-full px-1 text-center font-mono text-[10px] leading-4";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `py-2 whitespace-nowrap decoration-2 underline-offset-8 hover:underline ${isActive ? "underline" : ""}`;

export default function Navbar() {
  const { pathname, search } = useLocation(); // current URL, e.g. "/c/consoles-handhelds" and "?sub=handhelds"
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuFor = useNavMenus();

  // A selector: Navbar re-renders only when this number changes, not on every cart update
  const cartCount = useCart((s) => s.items.reduce((sum, item) => sum + item.quantity, 0));
  const wishlistCount = useWishlist((s) => s.productIds.length);
  const { data: me } = useMe();
  const user = me?.data;

  // Replies from support they haven't read yet (signed-in customers only)
  const { data: notes } = useAccountNotifications(Boolean(user));
  const unread = notes?.unreadReplies ?? 0;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close the mobile menu whenever the page changes, including "?sub=…" changes on the same page
  const page = pathname + search;
  const [lastPage, setLastPage] = useState(page);
  if (page !== lastPage) {
    setLastPage(page);
    setMenuOpen(false);
  }

  // See-through over the homepage hero, until you scroll
  const transparent = pathname === "/" && !scrolled;

  const accountLabel = user
    ? `Your account, ${user.firstName}${unread ? `, ${unread} new ${unread === 1 ? "reply" : "replies"} from support` : ""}`
    : "Sign in";

  return (
    <header
      className={`sticky top-0 z-40 transition-colors duration-300 ${
        transparent ? "bg-transparent" : "bg-ice/90 shadow-[0_1px_0_var(--color-line)] backdrop-blur-md"
      }`}
    >
      {/* Slims from 80px to 64px on desktop once you scroll */}
      <div
        className={`container-page flex h-16 items-center gap-4 transition-[height] duration-300 lg:gap-8 ${
          scrolled ? "lg:h-16" : "lg:h-20"
        }`}
      >
        <Logo compact={scrolled} />

        {/* Desktop links: hidden below 1024px (lg) */}
        <nav aria-label="Main" className="hidden lg:ml-4 lg:block xl:ml-16">
         <ul className="flex items-center gap-3 text-[15px] font-semibold xl:gap-5">
            {NAV_LINKS.map((link) => {
              const items = menuFor(link.to);
              return items.length > 0 ? (
                <NavDropdown key={link.to} label={link.label} to={link.to} items={items} />
              ) : (
                <li key={link.to}>
                  <NavLink to={link.to} className={linkClass}>
                    {link.label}
                  </NavLink>
                </li>
              );
            })}
            {/* The builder isn't a category, so it gets a button of its own after them */}
            <li>
              <NavLink
                to="/build"
                className={({ isActive }) =>
                  `inline-flex h-10 items-center rounded-full bg-sky px-4 whitespace-nowrap text-navy transition hover:shadow-[0_8px_20px_rgb(60_120_200/0.35)] ${
                    isActive ? "ring-2 ring-navy" : ""
                  }`
                }
              >
                Build your setup
              </NavLink>
            </li>
          </ul>
        </nav>

        {/* The full search box only from 1280px; smaller screens get the icon below */}
        <SearchBox frosted={transparent} className="ml-auto hidden w-56 xl:flex xl:w-64" />

        <div className="ml-auto flex items-center xl:ml-0">
          <CurrencySwitcher className="mr-1 hidden lg:block" />
          <Link to="/search" aria-label="Search" className={`${iconBtn} xl:hidden`}>
            <Search size={22} />
          </Link>

          {/* With an unread reply, the icon goes straight to their orders */}
          <Link to={unread ? "/account/orders" : "/account"} aria-label={accountLabel} className={iconBtn}>
            {user ? (
              <span className="grid size-8 place-items-center rounded-full bg-navy text-sm font-semibold text-ice">
                {user.firstName.charAt(0).toUpperCase()}
              </span>
            ) : (
              <User size={22} />
            )}
            {unread > 0 && (
              <span aria-hidden="true" className={`${cornerCount} bg-[#e11d48] font-bold text-white`}>
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </Link>

          <Link to="/wishlist" aria-label={`Wishlist, ${wishlistCount} items`} className={`${iconBtn} hidden sm:grid`}>
            <Heart size={22} />
            {wishlistCount > 0 && (
              <span className={`${cornerCount} bg-navy text-ice`}>{wishlistCount}</span>
            )}
          </Link>

          <Link to="/cart" aria-label={`Bag, ${cartCount} items`} className={iconBtn}>
            <ShoppingBag size={22} />
            {cartCount > 0 && (
              <span className={`${cornerCount} bg-navy text-ice`}>{cartCount}</span>
            )}
          </Link>
          <button
            type="button"
            aria-label="Open menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
            className={`${iconBtn} lg:hidden`}
          >
            <Menu size={24} />
          </button>
        </div>
      </div>

      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </header>
  );
}