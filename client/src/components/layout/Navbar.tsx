import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Menu, Search, ShoppingBag, User } from "lucide-react";
import { NAV_LINKS } from "@/lib/constants";
import Logo from "./Logo";
import MobileMenu from "./MobileMenu";
import NavDropdown from "./NavDropdown";
import CurrencySwitcher from "./CurrencySwitcher";
import { useCart } from "@/store/cart";
import { useMe } from "@/hooks/useAuth";
import { useNavMenus } from "@/hooks/useNavMenus";

// Shared classes for the round 44px icon buttons (44px = minimum comfortable tap size).
const iconBtn = "relative grid size-11 place-items-center rounded-full hover:bg-navy/5";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `py-2 decoration-2 underline-offset-8 hover:underline ${isActive ? "underline" : ""}`;

export default function Navbar() {
  const { pathname, search } = useLocation(); // current URL, e.g. "/c/consoles-handhelds" and "?sub=handhelds"
  const navigate = useNavigate(); // lets us change page from code
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuFor = useNavMenus();

  // A selector: Navbar re-renders only when this number changes, not on every cart update
  const cartCount = useCart((s) => s.items.reduce((sum, item) => sum + item.quantity, 0));
  const { data: me } = useMe();
  const user = me?.data;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close the mobile menu whenever the page changes, including "?sub=…" changes on the same page
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname, search]);

  // See-through over the homepage hero, until you scroll
  const transparent = pathname === "/" && !scrolled;

  function handleSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); // stop the browser reloading the page
    const q = new FormData(e.currentTarget).get("q")?.toString().trim();
    if (q) navigate(`/search?q=${encodeURIComponent(q)}`);
  }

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
        <nav aria-label="Main" className="hidden lg:ml-10 lg:block xl:ml-16">
          <ul className="flex gap-5 text-[15px] font-semibold">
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
          </ul>
        </nav>

        <form
          role="search"
          onSubmit={handleSearch}
          className={`ml-auto hidden h-11 w-56 items-center rounded-full border border-line pr-1 pl-4 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-navy lg:flex xl:w-64 ${
            transparent ? "bg-white/70 backdrop-blur" : "bg-white"
          }`}
        >
          <label htmlFor="nav-search" className="sr-only">
            Search products
          </label>
          <input
            id="nav-search"
            name="q"
            type="search"
            placeholder="Search for gear…"
            className="w-full bg-transparent outline-none placeholder:text-muted"
          />
          <button type="submit" aria-label="Search" className={iconBtn}>
            <Search size={20} />
          </button>
        </form>

        <div className="ml-auto flex items-center lg:ml-0">
          <CurrencySwitcher className="mr-1 hidden lg:block" />
          <Link to="/search" aria-label="Search" className={`${iconBtn} lg:hidden`}>
            <Search size={22} />
          </Link>
          <Link to="/account" aria-label={user ? `Your account, ${user.firstName}` : "Sign in"} className={iconBtn}>
            {user ? (
              <span className="grid size-8 place-items-center rounded-full bg-navy text-sm font-semibold text-ice">
                {user.firstName.charAt(0).toUpperCase()}
              </span>
            ) : (
              <User size={22} />
            )}
          </Link>
          <Link to="/cart" aria-label={`Bag, ${cartCount} items`} className={iconBtn}>
            <ShoppingBag size={22} />
            {cartCount > 0 && (
              <span className="absolute top-1 right-0.5 min-w-4 rounded-full bg-navy px-1 text-center font-mono text-[10px] leading-4 text-ice">
                {cartCount}
              </span>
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