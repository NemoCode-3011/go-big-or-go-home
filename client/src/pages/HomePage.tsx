import { Link } from 'react-router-dom';

// Placeholder until the hero is built in Phase 4.
// -mt-16 / lg:-mt-20 pull the section up under the navbar (same heights as the navbar),
// so the transparent navbar sits on top of it like in the prototype.
export default function HomePage() {
  return (
    <section className="-mt-16 bg-linear-to-b from-surface to-ice lg:-mt-20">
      <div className="container-page flex min-h-[85svh] flex-col justify-center pt-16 lg:pt-20">
        <p className="font-mono text-sm tracking-[0.3em]">PLAY WITHOUT LIMITS.</p>
        <h1 className="mt-4 font-display text-hero font-black uppercase italic">
          Go big.
          <br />
          Or go home.
        </h1>
        <p className="mt-6 max-w-md text-muted">
          The hero goes here in Phase 4. Scroll down and watch the navbar turn solid.
        </p>
        <Link
          to="/shop"
          className="mt-8 inline-flex h-14 w-fit items-center rounded-full bg-sky px-8 font-semibold"
        >
          SHOP GAMING GEAR
        </Link>
      </div>
    </section>
  );
}