import { Link, useLocation } from 'react-router-dom';

// Temporary page for routes built in later milestones.
export default function ComingSoonPage() {
  const { pathname } = useLocation();

  return (
    <section className="container-page section-space">
      <p className="font-mono text-sm text-muted">{pathname}</p>
      <h1 className="mt-3 font-display text-section font-black uppercase italic">Coming soon</h1>
      <p className="mt-4 max-w-prose text-muted">This page is built in a later milestone.</p>
      <Link to="/" className="mt-8 inline-flex h-12 items-center rounded-full bg-sky px-6 font-semibold">
        Back to home
      </Link>
    </section>
  );
}