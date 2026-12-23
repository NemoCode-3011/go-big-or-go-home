import { useState } from "react";

// A small "who built this" note for Trilot's sample sites.
// It uses Trilot's own colours (not the demo's), so it never looks like part of the fake brand.
// Same file in every demo: change STUDIO_URL here once trilottechnologies.com is live.

const STUDIO_URL = "https://trilottechnologies.vercel.app/start-project";
const HIDDEN_KEY = "trilot-badge-hidden";

type Props = {
  // Which demo this is, so the visit shows up in Trilot's analytics
  demo: string;
  // Lifts the badge on phones, for pages with their own bar pinned to the bottom
  mobileLift?: number;
};

export default function TrilotBadge({ demo, mobileLift = 0 }: Props) {
  const [hidden, setHidden] = useState(() => {
    try {
      return sessionStorage.getItem(HIDDEN_KEY) === "1";
    } catch {
      return false;
    }
  });

  if (hidden) return null;

  const close = () => {
    setHidden(true);
    try {
      sessionStorage.setItem(HIDDEN_KEY, "1");
    } catch {
      // Private browsing: it just comes back next visit
    }
  };

  const href = `${STUDIO_URL}?utm_source=${encodeURIComponent(demo)}&utm_medium=demo-badge`;

  return (
    <aside aria-label="About this website" className="trilot-badge">
      {/* Plain CSS so it works the same in every demo, whatever styling the demo uses */}
      <style>{`
        .trilot-badge {
          position: fixed; left: 16px; bottom: 16px; z-index: 9999;
          display: flex; align-items: center; gap: 10px;
          max-width: calc(100vw - 32px);
          padding: 9px 8px 9px 14px; border-radius: 999px;
          background: #0a1c22; color: #f1f6f4;
          font: 500 13px/1.3 system-ui, -apple-system, "Segoe UI", sans-serif;
          box-shadow: 0 6px 24px rgba(0, 0, 0, 0.28);
        }
        .trilot-badge a { color: #ffc801; font-weight: 700; text-decoration: none; white-space: nowrap; }
        .trilot-badge a:hover, .trilot-badge a:focus-visible { text-decoration: underline; }
        .trilot-badge .trilot-dot { width: 7px; height: 7px; border-radius: 50%; background: #ffc801; flex: none; }
        .trilot-badge .trilot-long { display: none; }
        .trilot-badge button {
          flex: none; width: 24px; height: 24px; border: 0; border-radius: 50%;
          background: rgba(241, 246, 244, 0.12); color: #f1f6f4; cursor: pointer;
          font: 600 15px/1 system-ui, sans-serif;
        }
        .trilot-badge button:hover { background: rgba(241, 246, 244, 0.24); }
        @media (min-width: 768px) {
          .trilot-badge .trilot-long { display: inline; }
          .trilot-badge .trilot-short { display: none; }
        }
        @media (max-width: 1023px) {
          .trilot-badge { bottom: ${16 + mobileLift}px; }
        }
        @media print { .trilot-badge { display: none; } }
      `}</style>

      <span className="trilot-dot" aria-hidden="true" />
      <span>
        <span className="trilot-long">Sample build by Trilot Technologies · Want a custom site like this? </span>
        <span className="trilot-short">Sample build by Trilot · </span>
        <a href={href} target="_blank" rel="noopener">
          Start a project &rarr;
        </a>
      </span>
      <button type="button" onClick={close} aria-label="Hide this note">
        &times;
      </button>
    </aside>
  );
}
