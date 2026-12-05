import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { PlatformTab, ProductSummary } from "@/types/catalogue";
import ProductCard, {
  ProductCardSkeleton,
} from "@/components/catalogue/ProductCard";
import SectionHeading from "./SectionHeading";

const TABS: { key: PlatformTab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "playstation", label: "PlayStation" },
  { key: "xbox", label: "Xbox" },
  { key: "nintendo", label: "Nintendo" },
  { key: "pc", label: "PC" },
];

type TrendingGearProps = {
  trending: Record<PlatformTab, ProductSummary[]> | undefined;
};

export default function TrendingGear({ trending }: TrendingGearProps) {
  const [tab, setTab] = useState<PlatformTab>("all");
  const [pill, setPill] = useState({ left: 0, width: 0 });
  const tabRefs = useRef<
    Partial<Record<PlatformTab, HTMLButtonElement | null>>
  >({});
  const rowRef = useRef<HTMLOListElement>(null);

  // Slide the dark pill under whichever tab is selected. useLayoutEffect measures before
  // the browser paints, so the pill never flashes in the wrong place.
  useLayoutEffect(() => {
    const move = () => {
      const el = tabRefs.current[tab];
      if (el) setPill({ left: el.offsetLeft, width: el.offsetWidth });
    };
    move();
    window.addEventListener("resize", move);
    return () => window.removeEventListener("resize", move);
  }, [tab]);

  const choose = (key: PlatformTab) => {
    setTab(key);
    rowRef.current?.scrollTo({ left: 0 });
  };

  // Left/right arrows move between tabs, the way screen-reader users expect a tab list to work
  const onTabKey = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const i = TABS.findIndex((t) => t.key === tab);
    const next =
      TABS[(i + (e.key === "ArrowRight" ? 1 : -1) + TABS.length) % TABS.length]
        .key;
    choose(next);
    tabRefs.current[next]?.focus();
  };

  const scrollRow = (dir: 1 | -1) => {
    const row = rowRef.current;
    if (row)
      row.scrollBy({ left: dir * row.clientWidth * 0.8, behavior: "smooth" });
  };

  const products = trending?.[tab];

  return (
    <section aria-labelledby="trend-title" className="bg-white">
      <div className="container-page section-space">
        <SectionHeading
          id="trend-title"
          title="Trending gear"
          intro="What players are buying right now. Pick your side."
        />

        <div className="-mt-6 mb-6 flex flex-wrap items-center justify-between gap-4 sm:-mt-10">
          <div
            role="tablist"
            aria-label="Filter by platform"
            onKeyDown={onTabKey}
            className="relative flex max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-white p-1 [scrollbar-width:none]"
          >
            <span
              aria-hidden="true"
              className="absolute top-1 h-10 rounded-full bg-navy transition-all duration-300"
              style={{ left: pill.left, width: pill.width }}
            />
            {TABS.map((t) => (
              <button
                key={t.key}
                ref={(el) => {
                  tabRefs.current[t.key] = el;
                }}
                role="tab"
                aria-selected={tab === t.key}
                aria-controls="trend-row"
                tabIndex={tab === t.key ? 0 : -1}
                onClick={() => choose(t.key)}
                className={`relative z-10 h-10 shrink-0 rounded-full px-4 font-semibold transition-colors ${tab === t.key ? "text-ice" : "text-navy"}`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="hidden gap-2 lg:flex">
            <ScrollButton dir={-1} onClick={scrollRow} />
            <ScrollButton dir={1} onClick={scrollRow} />
          </div>
        </div>

        {/* key={tab} remounts the list on every tab change, which replays the fade-in */}
        <ol
          key={tab}
          id="trend-row"
          ref={rowRef}
          role="tabpanel"
          aria-labelledby="trend-title"
          className="flex animate-fade-in snap-x snap-mandatory gap-3 overflow-x-auto pt-2 pb-6 [scrollbar-width:none] lg:gap-5"
        >
          {products
            ? products.map((p, i) => (
                <li
                  key={p.id}
                  className="relative w-[80vw] shrink-0 snap-start pl-20 sm:w-[320px] sm:pl-24"
                >
                  <span
                    aria-hidden="true"
                    className={`absolute bottom-2 left-0 font-display text-[140px] leading-[.8] tracking-[-.04em] select-none [-webkit-text-stroke:2px_var(--color-navy)] sm:text-[180px] ${i < 3 ? "text-sky" : "text-ice"}`}
                  >
                    {i + 1}
                  </span>
                  <span className="sr-only">Number {i + 1}: </span>
                  <div className="relative">
                    <ProductCard product={p} />
                  </div>
                </li>
              ))
            : Array.from({ length: 4 }, (_, i) => (
                <li
                  key={i}
                  className="w-[78vw] shrink-0 pl-16 sm:w-[300px] sm:pl-20"
                >
                  <ProductCardSkeleton />
                </li>
              ))}
        </ol>
        {products?.length === 0 && (
          <p className="text-muted">Nothing trending on this platform yet.</p>
        )}
      </div>
    </section>
  );
}

function ScrollButton({
  dir,
  onClick,
}: {
  dir: 1 | -1;
  onClick: (dir: 1 | -1) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onClick(dir)}
      aria-label={dir === 1 ? "Next products" : "Previous products"}
      className="grid size-12 place-items-center rounded-full border-[1.5px] border-navy transition hover:bg-navy hover:text-ice"
    >
      {dir === 1 ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
    </button>
  );
}
