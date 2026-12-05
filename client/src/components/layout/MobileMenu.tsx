import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { X } from "lucide-react";
import { NAV_LINKS } from "@/lib/constants";
import Logo from "./Logo";
import CurrencySwitcher from "./CurrencySwitcher";

// onClose is a function prop: the parent (Navbar) owns the "open" state,
// and this component asks the parent to close it. "() => void" = takes nothing, returns nothing.
type MobileMenuProps = {
  open: boolean;
  onClose: () => void;
};

const MORE_LINKS = [
  { label: "Build your setup", to: "/build" },
  { label: "My account", to: "/account" },
  { label: "Track an order", to: "/order-lookup" },
];

export default function MobileMenu({ open, onClose }: MobileMenuProps) {
  // useRef gives direct access to a DOM element after it renders.
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  // Sync the `open` prop to the native <dialog>. showModal() traps focus inside
  // and makes the page behind it inert. The Escape key closes it for free.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      closeRef.current?.focus();
    }
    if (!open && dialog.open) dialog.close();
    document.documentElement.style.overflow = open ? "hidden" : ""; // stop the page scrolling behind
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-label="Menu"
      className="dark m-0 h-dvh max-h-none w-full max-w-none bg-navy text-ice backdrop:bg-navy/60"
    >
      <div className="container-page flex h-16 items-center justify-between">
        <Logo onDark />
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="grid size-11 place-items-center rounded-full hover:bg-ice/10"
        >
          <X size={26} />
        </button>
      </div>

      <nav aria-label="Mobile" className="container-page mt-6">
        <ul>
          {NAV_LINKS.map((link) => (
            <li key={link.to}>
              <Link
                to={link.to}
                className="block py-1.5 font-display text-5xl font-black uppercase italic hover:text-sky"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
        <ul className="mt-8 space-y-1 border-t border-ice/15 pt-6">
          {MORE_LINKS.map((link) => (
            <li key={link.to}>
              <Link
                to={link.to}
                className="block py-2 text-lg text-ice/85 hover:text-sky"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
        <CurrencySwitcher showLabel className="mt-8" />
      </nav>
    </dialog>
  );
}
