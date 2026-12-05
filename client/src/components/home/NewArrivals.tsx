import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { ProductSummary } from '@/types/catalogue';
import Price from '@/components/catalogue/Price';
import { useInView } from '@/hooks/useInView';
import { gameTitle, shortPlatform } from '@/lib/platforms';
import SectionHeading from './SectionHeading';

// Thumbnails use RAWG's 640px images; the full-screen backdrop asks for the 1280px version.
const large = (url: string) => url.replace('/resize/640/', '/resize/1280/');

type NewArrivalsProps = { products: ProductSummary[] | undefined };

export default function NewArrivals({ products }: NewArrivalsProps) {
  const [active, setActive] = useState(0);
  const [autoplay, setAutoplay] = useState(true); // turns off for good once someone picks a game
  const [hovering, setHovering] = useState(false);
  const { ref, inView } = useInView<HTMLElement>({ threshold: 0.3 });

  if (products && products.length === 0) return null;

  const current = products?.[active];
  // The progress bar only runs while the section is on screen and nobody's hovering it
  const running = autoplay && inView && !hovering;
  const next = () => products && setActive((i) => (i + 1) % products.length);

  return (
    <section
      ref={ref}
      aria-labelledby="new-title"
      onPointerEnter={() => setHovering(true)}
      onPointerLeave={() => setHovering(false)}
      className="relative isolate flex min-h-[680px] flex-col justify-end overflow-hidden bg-navy text-ice lg:min-h-[780px]"
    >
      {/* Backdrop: a new key remounts the image, which replays the fade-in */}
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        {current?.imageUrl && (
          <img key={current.id} src={large(current.imageUrl)} alt="" className="size-full animate-fade-in object-cover" />
        )}
      </div>
      {/* Shading so the text always reads, whatever the screenshot looks like */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgb(5_15_42/.92)_0%,rgb(5_15_42/.55)_45%,rgb(5_15_42/.1)_75%),linear-gradient(0deg,rgb(5_15_42/.95)_0%,rgb(5_15_42/0)_55%)]"
      />

      <div className="container-page w-full pt-16 pb-10 sm:pb-14">
        <SectionHeading id="new-title" title="New arrivals" link={{ to: '/c/video-games?sort=newest', label: 'All games' }} dark />

        {current ? (
          <div key={current.id} className="min-h-[260px] max-w-2xl animate-fade-in" aria-live="polite">
            <p className="inline-flex items-center gap-2 font-mono text-xs tracking-[.12em] text-sky uppercase">
              <span className="size-2 rounded-full bg-sky" /> Out now
            </p>
            <h3 className="mt-3 font-display text-[48px] leading-[.86] uppercase sm:text-[72px] lg:text-[88px]">
              {current.platforms.length ? gameTitle(current.name) : current.name}
            </h3>
            {current.platforms.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-2" aria-label="Platforms">
                {current.platforms.map((p) => (
                  <li key={p} className="rounded-full border border-ice/25 px-3 py-1 text-sm">{shortPlatform(p)}</li>
                ))}
              </ul>
            )}
            <div className="mt-6 flex flex-wrap items-center gap-4">
              {/* Light pill so the price reads on the dark backdrop */}
              <span className="rounded-full bg-ice px-4 py-2 text-navy">
                <Price kobo={current.minPriceKobo} compareAtKobo={current.compareAtPriceKobo} />
              </span>
              <Link
                to={`/p/${current.slug}`}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-sky px-6 font-semibold text-navy transition hover:-translate-y-0.5"
              >
                View game <ArrowRight size={18} />
              </Link>
            </div>
          </div>
        ) : (
          <div className="min-h-[260px] max-w-2xl animate-pulse space-y-4">
            <div className="h-16 w-3/4 rounded bg-ice/10" />
            <div className="h-6 w-1/3 rounded bg-ice/10" />
          </div>
        )}

        <ul aria-label="Choose a new arrival" className="mt-9 flex snap-x snap-mandatory gap-3.5 overflow-x-auto pt-1 pb-2 [scrollbar-width:none]">
          {products?.map((p, i) => (
            <li key={p.id} className="w-44 shrink-0 snap-start sm:w-52">
              <button
                type="button"
                aria-current={i === active}
                aria-label={p.name}
                onClick={() => {
                  setActive(i);
                  setAutoplay(false);
                }}
                onFocus={() => setActive(i)}
                onPointerEnter={(e) => e.pointerType === 'mouse' && setActive(i)}
                className={`relative block aspect-[16/10] w-full overflow-hidden rounded-2xl border-2 bg-ice/5 text-left transition ${
                  i === active ? '-translate-y-1 border-sky' : 'border-transparent opacity-75 hover:opacity-100'
                }`}
              >
                {p.imageUrl && <img src={p.imageUrl} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />}
                <span className="absolute inset-x-2.5 bottom-2 line-clamp-2 text-[13px] leading-tight font-semibold text-white [text-shadow:0_1px_8px_rgb(0_0_0/.8)]">
                  {p.platforms.length ? gameTitle(p.name) : p.name}
                </span>
                {/* When the bar finishes filling, onAnimationEnd moves to the next game: no timers needed */}
                {autoplay && i === active && (
                  <span
                    key={active}
                    onAnimationEnd={next}
                    className="absolute bottom-0 left-0 h-[3px] animate-progress bg-sky"
                    style={{ animationPlayState: running ? 'running' : 'paused' }}
                  />
                )}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}