import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { apiGet } from '@/lib/api';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useCategories } from '@/hooks/useCategories';
import type { ProductListResponse } from '@/types/catalogue';
import ProductCard, { ProductCardSkeleton } from '@/components/catalogue/ProductCard';

const SORTS = [
  ['relevance', 'Best match'],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'],
  ['newest', 'Newest'],
] as const;

const POPULAR = ['PS5', 'GTA VI', 'RTX 5070', 'Headset', 'OLED monitor', 'Switch 2'];
const PAGE_SIZE = 24;

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const sort = params.get('sort') ?? 'relevance';
  const page = Math.max(1, Number(params.get('page')) || 1);

  // The box shows what you're typing; the URL only updates once you pause
  const [text, setText] = useState(q);
  const term = useDebouncedValue(text.trim(), 350);

  // Typing updates the URL. replace: true means Back doesn't step through every half-typed word.
  useEffect(() => {
    if (term === q) return;
    const next: Record<string, string> = {};
    if (term) next.q = term;
    if (sort !== 'relevance') next.sort = sort;
    setParams(next, { replace: true }); // a new search starts back on page 1
  }, [term]); // eslint-disable-line react-hooks/exhaustive-deps

  // The URL changed somewhere else (the nav box, the Back button): show that in the box
  const [lastQ, setLastQ] = useState(q);
  if (q !== lastQ) {
    setLastQ(q);
    setText(q);
  }

  const { data, isPending, isError, refetch, isPlaceholderData } = useQuery({
    queryKey: ['search', q, sort, page],
    queryFn: () => apiGet<ProductListResponse>('/products', { q, sort, page, limit: PAGE_SIZE }),
    enabled: q.length > 0,
    placeholderData: keepPreviousData,
  });

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value === null) next.delete(key);
    else next.set(key, value);
    if (key !== 'page') next.delete('page'); // changing the sort starts again from page 1
    setParams(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const total = data?.meta.total ?? 0;
  const totalPages = data?.meta.totalPages ?? 0;

  return (
    <div className="container-page pt-8 pb-20 lg:pt-12">
      <h1 className="font-display text-[44px] leading-[.9] uppercase sm:text-[64px]">Search</h1>

      <label htmlFor="search-page-input" className="sr-only">Search products</label>
      <div className="mt-6 flex h-14 max-w-2xl items-center gap-3 rounded-full border border-line bg-white px-5 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-navy">
        <Search size={22} className="shrink-0 text-muted" />
        <input
          id="search-page-input"
          type="search"
          autoFocus={!q} // arriving from the phone's search icon: ready to type straight away
          autoComplete="off"
          placeholder="Consoles, games, graphics cards…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full bg-transparent text-base outline-none placeholder:text-muted"
        />
      </div>

      {!q ? (
        <Suggestions title="Popular searches" items={POPULAR} onPick={setText} />
      ) : isError ? (
        <div className="mt-10">
          <p className="text-muted">Search isn't working right now.</p>
          <button type="button" onClick={() => refetch()} className="mt-2 font-semibold underline">Try again</button>
        </div>
      ) : (
        <>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
            <p className="text-muted" aria-live="polite">
              {isPending ? 'Searching…' : `${total} ${total === 1 ? 'result' : 'results'} for "${q}"`}
            </p>
            {total > 0 && (
              <label className="flex items-center gap-2 text-sm">
                <span className="text-muted">Sort</span>
                <select
                  value={sort}
                  onChange={(e) => setParam('sort', e.target.value === 'relevance' ? null : e.target.value)}
                  className="h-10 rounded-full border border-line bg-white px-4 font-semibold"
                >
                  {SORTS.map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {isPending ? (
            <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 8 }, (_, i) => <ProductCardSkeleton key={i} />)}
            </div>
          ) : total === 0 ? (
            <NoResults q={q} onPick={setText} />
          ) : (
            <>
              {/* Fades slightly while the next page or sort is loading */}
              <div className={`mt-6 grid grid-cols-2 gap-3 transition-opacity sm:gap-5 md:grid-cols-3 lg:grid-cols-4 ${isPlaceholderData ? 'opacity-60' : ''}`}>
                {data.data.map((p) => <ProductCard key={p.id} product={p} />)}
              </div>

              {totalPages > 1 && (
                <nav aria-label="Pages" className="mt-10 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setParam('page', String(page - 1))}
                    className="h-11 rounded-full border border-line bg-white px-5 font-semibold disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="text-sm text-muted">Page {page} of {totalPages}</span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setParam('page', String(page + 1))}
                    className="h-11 rounded-full border border-line bg-white px-5 font-semibold disabled:opacity-40"
                  >
                    Next
                  </button>
                </nav>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

function Suggestions({ title, items, onPick }: { title: string; items: string[]; onPick: (q: string) => void }) {
  return (
    <section className="mt-10">
      <h2 className="text-sm font-semibold text-muted">{title}</h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {items.map((item) => (
          <li key={item}>
            <button type="button" onClick={() => onPick(item)} className="h-10 rounded-full border border-line bg-white px-4 font-semibold hover:border-navy">
              {item}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

// No matches: suggest popular searches and the categories, so it's never a dead end
function NoResults({ q, onPick }: { q: string; onPick: (q: string) => void }) {
  const { data: categories } = useCategories();
  return (
    <div className="mt-10">
      <p className="font-display text-3xl uppercase">Nothing for "{q}"</p>
      <p className="mt-2 text-muted">Check the spelling, try fewer words, or browse a category instead.</p>
      <Suggestions title="Try one of these" items={POPULAR} onPick={onPick} />
      {categories && categories.length > 0 && (
        <section className="mt-8">
          <h2 className="text-sm font-semibold text-muted">Browse</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link to={`/c/${c.slug}`} className="inline-flex h-10 items-center rounded-full bg-navy px-4 font-semibold text-ice hover:bg-navy/90">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}