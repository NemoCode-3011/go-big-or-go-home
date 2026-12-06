import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { SlidersHorizontal, X } from 'lucide-react';
import { apiGet } from '@/lib/api';
import { useCategories } from '@/hooks/useCategories';
import { formatSpecValue } from '@/lib/specs';
import { formatMoney } from '@/lib/money';
import type { ProductListResponse } from '@/types/catalogue';
import ProductCard, { ProductCardSkeleton } from '@/components/catalogue/ProductCard';
import FilterPanel from '@/components/catalogue/FilterPanel';
import type { Filters } from '@/components/catalogue/FilterPanel';
import Pagination from '@/components/catalogue/Pagination';
import Drawer from '@/components/ui/Drawer';
import ErrorState from '@/components/ui/ErrorState';
import NotFoundPage from './NotFoundPage';

const SORT_OPTIONS = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'newest', label: 'Newest' },
];

const chip = 'shrink-0 rounded-full border px-4 py-2 text-sm font-semibold';

// Every "spec_<slug>=A|B" in the URL, as { slug: ['A', 'B'] }
function readSpecs(params: URLSearchParams) {
  const specs: Record<string, string[]> = {};
  params.forEach((value, key) => {
    if (key.startsWith('spec_') && value) specs[key.slice(5)] = value.split('|');
  });
  return specs;
}

export default function CategoryPage() {
  const { category: categorySlug } = useParams(); // undefined on /shop
  const [searchParams, setSearchParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);

  // The URL is the single source of truth for filters, sort and page
  const sub = searchParams.get('sub') ?? undefined;
  const sort = searchParams.get('sort') ?? 'recommended';
  const page = Number(searchParams.get('page') ?? 1);
  const filters: Filters = {
    brands: searchParams.get('brand')?.split(',').filter(Boolean) ?? [],
    minPrice: searchParams.get('minPrice') ?? '',
    maxPrice: searchParams.get('maxPrice') ?? '',
    inStock: searchParams.get('inStock') === '1',
    specs: readSpecs(searchParams),
  };

  const categoriesQuery = useCategories();
  const categories = categoriesQuery.data ?? [];
  const category = categories.find((c) => c.slug === categorySlug);

  // Spec filters pass straight through to the API with the same names they have in the URL
  const specParams = Object.fromEntries(Object.entries(filters.specs).map(([slug, values]) => [`spec_${slug}`, values.join('|')]));

  const productsQuery = useQuery({
    // The key includes every input, so each filter combination is cached separately
    queryKey: ['products', categorySlug, searchParams.toString()],
    queryFn: () =>
      apiGet<ProductListResponse>('/products', {
        category: categorySlug,
        subcategory: sub,
        brand: searchParams.get('brand') ?? undefined,
        minPrice: filters.minPrice,
        maxPrice: filters.maxPrice,
        inStock: filters.inStock ? 'true' : undefined,
        ...specParams,
        sort,
        page,
      }),
    placeholderData: keepPreviousData, // keep showing old results while new ones load
  });

  // Change some URL params. Any change other than the page goes back to page 1.
  function updateParams(changes: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === '') next.delete(key);
      else next.set(key, value);
    }
    if (!('page' in changes)) next.delete('page');
    setSearchParams(next);
  }

  // Removes every filter but keeps the subcategory and sort you're on
  function clearFilters() {
    const next = new URLSearchParams();
    if (sub) next.set('sub', sub);
    if (sort !== 'recommended') next.set('sort', sort);
    setSearchParams(next);
  }

  // Unknown category slug
  if (categorySlug && categoriesQuery.isSuccess && !category) return <NotFoundPage />;

  const total = productsQuery.data?.meta.total ?? 0;
  const brands = productsQuery.data?.meta.brands ?? [];
  const specs = productsQuery.data?.meta.specs ?? [];
  const title = categorySlug ? (category?.name ?? '') : 'Shop all';

  // One removable chip per active filter, shown above the products
  const active: { key: string; label: string; remove: () => void }[] = [
    ...filters.brands.map((slug) => ({
      key: `brand-${slug}`,
      label: brands.find((b) => b.slug === slug)?.name ?? slug,
      remove: () => {
        const rest = filters.brands.filter((b) => b !== slug);
        updateParams({ brand: rest.length ? rest.join(',') : null });
      },
    })),
    ...(filters.minPrice || filters.maxPrice
      ? [
          {
            key: 'price',
            label: `${filters.minPrice ? formatMoney(Number(filters.minPrice) * 100, 'GBP') : 'Any'} – ${filters.maxPrice ? formatMoney(Number(filters.maxPrice) * 100, 'GBP') : 'Any'}`,
            remove: () => updateParams({ minPrice: null, maxPrice: null }),
          },
        ]
      : []),
    ...(filters.inStock ? [{ key: 'stock', label: 'In stock', remove: () => updateParams({ inStock: null }) }] : []),
    ...Object.entries(filters.specs).flatMap(([slug, values]) => {
      const facet = specs.find((s) => s.slug === slug);
      return values.map((value) => ({
        key: `${slug}-${value}`,
        label: facet ? formatSpecValue(value, facet.unit) : value,
        remove: () => {
          const rest = values.filter((v) => v !== value);
          updateParams({ [`spec_${slug}`]: rest.length ? rest.join('|') : null });
        },
      }));
    }),
  ];

  return (
    <div className="container-page py-10 lg:py-14">
      <header>
        <h1 className="font-display text-section font-black uppercase italic">{title}</h1>
        {category?.description && <p className="mt-3 max-w-prose text-muted">{category.description}</p>}
      </header>

      {/* Chips: subcategories on a category page, categories on /shop. Scrolls sideways on phones. */}
      <div className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0">
        {category ? (
          <>
            <button
              type="button"
              onClick={() => updateParams({ sub: null })}
              className={`${chip} ${!sub ? 'border-navy bg-navy text-ice' : 'border-line bg-white'}`}
            >
              All
            </button>
            {category.subcategories.map((s) => (
              <button
                key={s.slug}
                type="button"
                onClick={() => updateParams({ sub: s.slug })}
                className={`${chip} ${sub === s.slug ? 'border-navy bg-navy text-ice' : 'border-line bg-white'}`}
              >
                {s.name}
              </button>
            ))}
          </>
        ) : (
          categories.map((c) => (
            <Link key={c.slug} to={`/c/${c.slug}`} className={`${chip} border-line bg-white hover:border-navy`}>
              {c.name}
            </Link>
          ))
        )}
      </div>

      <div className="mt-8 lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10">
        {/* Desktop filters. They scroll on their own if they're taller than the screen. */}
        <aside className="hidden lg:block">
          <div className="sticky top-28 max-h-[calc(100svh-8rem)] overflow-y-auto pr-2">
            <FilterPanel brands={brands} specs={specs} filters={filters} onChange={updateParams} />
          </div>
        </aside>

        <section aria-label="Products">
          <div className="mb-5 flex items-center justify-between gap-3">
            <p className="text-sm text-muted" aria-live="polite">
              {productsQuery.isSuccess ? `${total} ${total === 1 ? 'product' : 'products'}` : '\u00A0'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFiltersOpen(true)}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-semibold lg:hidden"
              >
                <SlidersHorizontal size={18} /> Filters
                {active.length > 0 && (
                  <span className="grid size-5 place-items-center rounded-full bg-navy text-[11px] text-ice">{active.length}</span>
                )}
              </button>
              <label htmlFor="sort" className="sr-only">Sort by</label>
              <select
                id="sort"
                value={sort}
                onChange={(e) => updateParams({ sort: e.target.value === 'recommended' ? null : e.target.value })}
                className="h-11 rounded-full border border-line bg-white px-4 text-sm font-semibold"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Active filters: tap one to remove it */}
          {active.length > 0 && (
            <div className="mb-5 flex flex-wrap items-center gap-2">
              {active.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={f.remove}
                  aria-label={`Remove filter: ${f.label}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-navy pr-2.5 pl-3.5 text-sm font-semibold text-ice"
                >
                  {f.label} <X size={14} />
                </button>
              ))}
              <button type="button" onClick={clearFilters} className="px-2 text-sm font-semibold underline underline-offset-4">
                Clear all
              </button>
            </div>
          )}

          {productsQuery.isPending ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3">
              {Array.from({ length: 12 }, (_, i) => <ProductCardSkeleton key={i} />)}
            </div>
          ) : productsQuery.isError ? (
            <ErrorState onRetry={() => productsQuery.refetch()} />
          ) : productsQuery.data.data.length === 0 ? (
            <div className="rounded-card border border-line bg-white p-10 text-center">
              <p className="font-semibold">No products match these filters</p>
              <button type="button" onClick={clearFilters} className="mt-4 inline-flex h-11 items-center rounded-full bg-sky px-6 font-semibold">
                Clear filters
              </button>
            </div>
          ) : (
            <>
              <div className={`grid grid-cols-2 gap-3 transition-opacity sm:gap-5 md:grid-cols-3 ${productsQuery.isPlaceholderData ? 'opacity-60' : ''}`}>
                {productsQuery.data.data.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
              <Pagination
                page={page}
                totalPages={productsQuery.data.meta.totalPages}
                onChange={(n) => {
                  updateParams({ page: n === 1 ? null : String(n) });
                  window.scrollTo({ top: 0 });
                }}
              />
            </>
          )}
        </section>
      </div>

      {/* Mobile filters */}
      <Drawer
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filters"
        footer={
          <button type="button" onClick={() => setFiltersOpen(false)} className="h-12 w-full rounded-full bg-sky font-semibold">
            Show {total} {total === 1 ? 'result' : 'results'}
          </button>
        }
      >
        <FilterPanel brands={brands} specs={specs} filters={filters} onChange={updateParams} />
      </Drawer>
    </div>
  );
}