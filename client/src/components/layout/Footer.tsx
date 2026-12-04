import { Link } from "react-router-dom";
import {
  AUTHOR_NAME,
  AUTHOR_URL,
  CATEGORY_LINKS,
  TRILOT_URL,
} from "@/lib/constants";
import type { NavItem } from "@/lib/constants";
import Logo from "./Logo";

// Types can be built from other types: a column is a title plus a list of NavItems.
type FooterColumn = {
  title: string;
  links: NavItem[];
};

const COLUMNS: FooterColumn[] = [
  { title: "Shop", links: CATEGORY_LINKS },
  {
    title: "Account",
    links: [
      { label: "Sign in", to: "/login" },
      { label: "Create account", to: "/register" },
      { label: "Track an order", to: "/order-lookup" },
      { label: "Build your setup", to: "/build" },
    ],
  },
  {
    title: "Help",
    links: [
      { label: "Delivery & returns", to: "/delivery-returns" },
      { label: "Privacy notice", to: "/privacy" },
      { label: "Terms of use", to: "/terms" },
    ],
  },
];

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    // "dark" switches focus rings to Sky Blue (see index.css)
    <footer className="dark bg-navy text-ice">
      {/* 1 column on phones, 2 on tablets, 4 on desktop */}
      <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4 lg:py-20">
        <div>
          <Logo onDark />
          <p className="mt-5 max-w-xs text-sm text-ice/75">
            Consoles, PC gear and accessories for players who don’t hold back.
          </p>
          <Link
            to="/#newsletter"
            className="mt-5 inline-flex h-11 items-center rounded-full border border-sky px-5 text-sm font-semibold text-sky hover:bg-sky hover:text-navy"
          >
            Join the newsletter
          </Link>
        </div>

        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="font-mono text-xs tracking-widest text-sky uppercase">
              {col.title}
            </h2>
            <ul className="mt-4 space-y-1">
              {col.links.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="inline-block py-1.5 text-sm text-ice/80 hover:text-sky"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="border-t border-ice/15">
        <div className="container-page flex flex-col gap-2 py-6 text-xs text-ice/70 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} GO BIG OR GO HOME. Portfolio demo: no real payments.</p>
          <p>
            Built by{" "}
            <a
              href={AUTHOR_URL}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-sky hover:underline"
            >
              {AUTHOR_NAME}
            </a>
            {" · "}
            <a
              href={TRILOT_URL}
              target="_blank"
              rel="noreferrer"
              className="text-ice/80 hover:text-sky hover:underline"
            >
              Trilot Technologies
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
