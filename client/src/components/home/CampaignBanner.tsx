import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { ProductSummary } from '@/types/catalogue';
import Price from '@/components/catalogue/Price';
import { gameTitle } from '@/lib/platforms';

type CampaignBannerProps = { deals: ProductSummary[] | undefined };

const percentOff = (p: ProductSummary) =>
  p.compareAtPriceKobo ? Math.round((1 - p.minPriceKobo / p.compareAtPriceKobo) * 100) : 0;

export default function CampaignBanner({ deals }: CampaignBannerProps) {
  if (!deals || deals.length === 0) return null;

  const top = deals[0]; // the server already sorts biggest discount first
  const best = percentOff(top);

  return (
    <section aria-labelledby="camp-title" className="relative overflow-hidden bg-navy text-ice">
      {/* Soft glow in the corner */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-1/4 -right-[10%] aspect-square w-[60%] rounded-full bg-[radial-gradient(circle,rgb(123_187_255/.35),rgb(184_169_255/.15)_40%,transparent_70%)]"
      />
      <div className="container-page relative grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-[1.1fr_.9fr]">
        <div>
          <p className="mb-4 inline-flex items-center gap-2 font-mono text-xs tracking-[.12em] text-sky uppercase">
            <span className="size-2 animate-pulse rounded-full bg-sky" /> Price drops · this week
          </p>
          <h2 id="camp-title" className="font-display text-[48px] leading-[.86] uppercase sm:text-[72px] lg:text-[92px]">
            Up to <span className="bg-linear-to-r from-sky to-lavender bg-clip-text text-transparent">{best}% off</span> the
            gear on your wishlist
          </h2>
          <p className="mt-5 max-w-md text-lg text-ice/70">Controllers, headsets, games and more, while stock lasts.</p>
          <Link
            to={`/p/${top.slug}`}
            className="mt-7 inline-flex h-13 items-center gap-2 rounded-full bg-sky px-7 font-semibold text-navy shadow-lift transition hover:-translate-y-0.5"
          >
            Grab the top deal <ArrowRight size={18} />
          </Link>
          <Countdown />
        </div>

        {/* The top deal in a light spotlight, so its white photo background blends in */}
        <Link to={`/p/${top.slug}`} className="group relative mx-auto aspect-square w-full max-w-[440px]" aria-label={`${top.name}, ${best}% off`}>
          <div className="absolute inset-[6%] rounded-full bg-ice" />
          {top.imageUrl && (
            <img
              src={top.imageUrl}
              alt=""
              className="absolute inset-[16%] size-[68%] object-contain mix-blend-multiply transition duration-500 group-hover:scale-105 group-hover:-rotate-3"
            />
          )}
          <span className="absolute top-[2%] right-[2%] grid aspect-square w-[30%] rotate-12 place-items-center rounded-full bg-lavender text-center text-navy shadow-lift">
            <span>
              <span className="block font-display text-[clamp(28px,5vw,48px)] leading-[.8]">−{best}%</span>
              <span className="text-xs font-semibold">top deal</span>
            </span>
          </span>
        </Link>
      </div>

      <DealTicker deals={deals} />
    </section>
  );
}

// Counts down to Sunday night: "this week's" deals always have a real end.
function Countdown() {
  const endOfWeek = () => {
    const d = new Date();
    d.setDate(d.getDate() + ((7 - d.getDay()) % 7)); // this Sunday (today if it's Sunday)
    d.setHours(23, 59, 59, 0);
    return d.getTime();
  };
  const [left, setLeft] = useState(() => Math.max(0, endOfWeek() - Date.now()));

  useEffect(() => {
    const id = setInterval(() => setLeft(Math.max(0, endOfWeek() - Date.now())), 1000);
    return () => clearInterval(id);
  }, []);

  const s = Math.floor(left / 1000);
  const parts: [string, number][] = [
    ['days', Math.floor(s / 86400)],
    ['hrs', Math.floor(s / 3600) % 24],
    ['min', Math.floor(s / 60) % 60],
    ['sec', s % 60],
  ];

  return (
    <div className="mt-7 flex gap-2.5" role="timer" aria-label="Time left on this week's deals">
      {parts.map(([label, value]) => (
        <div key={label} className="min-w-16 rounded-2xl border border-ice/20 px-2 py-2.5 text-center">
          <span className="block font-mono text-2xl">{String(value).padStart(2, '0')}</span>
          <span className="text-xs text-ice/60">{label}</span>
        </div>
      ))}
    </div>
  );
}

// The strip of deals that scrolls forever. The list is drawn twice side by side and slid
// left by half its width, so the end joins the start without a jump. Hover pauses it.
function DealTicker({ deals }: { deals: ProductSummary[] }) {
  const items = (hidden: boolean) =>
    deals.map((d) => (
      <li key={`${hidden}-${d.id}`} aria-hidden={hidden || undefined} className="flex shrink-0 items-center gap-3 px-7">
        <Link to={`/p/${d.slug}`} tabIndex={hidden ? -1 : undefined} className="font-semibold whitespace-nowrap hover:underline">
          {d.platforms.length ? gameTitle(d.name) : d.name}
        </Link>
        <Price kobo={d.minPriceKobo} compareAtKobo={d.compareAtPriceKobo} />
        <span className="rounded-md bg-navy px-1.5 py-0.5 text-xs font-semibold text-ice">−{percentOff(d)}%</span>
        <span aria-hidden="true" className="pl-4 opacity-50">✦</span>
      </li>
    ));

  return (
    <div className="overflow-hidden bg-sky text-navy">
      <ul aria-label="This week's price drops" className="flex w-max animate-marquee py-3.5 hover:[animation-play-state:paused]">
        {items(false)}
        {items(true)}
      </ul>
    </div>
  );
}