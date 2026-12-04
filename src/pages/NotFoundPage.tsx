import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <section className="container-page section-space text-center">
      <p className="font-display text-[clamp(6rem,22vw,14rem)] leading-none font-black italic">404</p>
      <h1 className="mt-2 text-title font-semibold">This page left the game.</h1>
      <p className="mt-3 text-muted">The link may be broken, or the page has moved.</p>
      <Link to="/" className="mt-8 inline-flex h-12 items-center rounded-full bg-sky px-6 font-semibold">
        Back to home
      </Link>
    </section>
  );
}