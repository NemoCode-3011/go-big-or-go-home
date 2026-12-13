import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, X } from "lucide-react";
import { NAV_LINKS } from "@/lib/constants";
import { useNavMenus } from "@/hooks/useNavMenus";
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
  const [expanded, setExpanded] = useState<string | null>(null); // which section's list is showing
  const menuFor = useNavMenus();

  // Start fresh next time it opens: fold every section back up when it closes
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) setExpanded(null);
  }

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
      className="dark m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto bg-navy text-ice backdrop:bg-navy/60"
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

      <nav aria-label="Mobile" className="container-page mt-6 pb-10">
        <ul>
          {NAV_LINKS.map((link) => {
            const items = menuFor(link.to);
            const isOpen = expanded === link.to;
            return (
              <li key={link.to} className="border-b border-ice/10 last:border-0">
                <div className="flex items-center justify-between gap-3">
                  <Link to={link.to} className="block py-1.5 font-display text-5xl font-black uppercase italic hover:text-sky">
                    {link.label}
                  </Link>
                  {items.length > 0 && (
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-label={`${isOpen ? "Hide" : "Show"} ${link.label} sections`}
                      onClick={() => setExpanded(isOpen ? null : link.to)}
                      className="grid size-11 shrink-0 place-items-center rounded-full border border-ice/20 hover:bg-ice/10"
                    >
                      <Plus size={22} className={`transition-transform duration-300 ${isOpen ? "rotate-45" : ""}`} />
                    </button>
                  )}
                </div>

                {/* The 0fr -> 1fr grid trick animates height smoothly without knowing the list's height.
                    inert stops the hidden links being tabbed to while the section is closed. */}
                {items.length > 0 && (
                  <div className={`grid transition-[grid-template-rows] duration-300 ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                    <ul className="overflow-hidden" inert={!isOpen}>
                      {items.map((item) => (
                        <li key={item.to}>
                          <Link to={item.to} className="block py-2 pl-1 text-lg text-ice/80 first:pt-1 hover:text-sky">
                            {item.label}
                          </Link>
                        </li>
                      ))}
                      <li aria-hidden="true" className="h-3" />
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <ul className="mt-8 space-y-1 border-t border-ice/15 pt-6">
          {MORE_LINKS.map((link) => (
            <li key={link.to}>
              <Link to={link.to} className="block py-2 text-lg text-ice/85 hover:text-sky">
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