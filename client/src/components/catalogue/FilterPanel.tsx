import { useId } from 'react';
import type { FormEvent } from 'react';
import type { BrandFacet } from '@/types/catalogue';

export type Filters = {
  brands: string[];
  minPrice: string;
  maxPrice: string;
  inStock: boolean;
};

type FilterPanelProps = {
  brands: BrandFacet[];
  filters: Filters;
  // The page owns the filters (in the URL). This panel only asks for changes.
  onChange: (changes: Record<string, string | null>) => void;
};

export default function FilterPanel({ brands, filters, onChange }: FilterPanelProps) {
  // The panel renders twice (desktop sidebar + mobile drawer), so ids must be unique.
  // useId gives each copy its own.
  const id = useId();

  function toggleBrand(slug: string) {
    const next = filters.brands.includes(slug)
      ? filters.brands.filter((b) => b !== slug)
      : [...filters.brands, slug];
    onChange({ brand: next.length ? next.join(',') : null });
  }

  function applyPrice(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    onChange({ minPrice: String(data.get('minPrice') ?? ''), maxPrice: String(data.get('maxPrice') ?? '') });
  }

  const hasFilters = filters.brands.length > 0 || filters.minPrice || filters.maxPrice || filters.inStock;

  return (
    <div className="space-y-8">
      {brands.length > 0 && (
        <fieldset>
          <legend className="font-mono text-xs tracking-widest uppercase">Brand</legend>
          <div className="mt-3 space-y-1">
            {brands.map((brand) => (
              <label key={brand.slug} className="flex min-h-11 cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={filters.brands.includes(brand.slug)}
                  onChange={() => toggleBrand(brand.slug)}
                  className="size-5 accent-navy"
                />
                <span className="flex-1">{brand.name}</span>
                <span className="text-sm text-muted">{brand.count}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {/* key resets the inputs when the URL values change (e.g. after "Clear all") */}
      <form key={`${filters.minPrice}-${filters.maxPrice}`} onSubmit={applyPrice}>
        <fieldset>
          <legend className="font-mono text-xs tracking-widest uppercase">Price (₦)</legend>
          <div className="mt-3 flex items-center gap-2">
            <label htmlFor={`${id}-min`} className="sr-only">Minimum price</label>
            <input
              id={`${id}-min`}
              name="minPrice"
              type="number"
              inputMode="numeric"
              min={0}
              placeholder="Min"
              defaultValue={filters.minPrice}
              className="h-11 w-full rounded-xl border border-line bg-white px-3"
            />
            <span aria-hidden="true">–</span>
            <label htmlFor={`${id}-max`} className="sr-only">Maximum price</label>
            <input
              id={`${id}-max`}
              name="maxPrice"
              type="number"
              inputMode="numeric"
              min={0}
              placeholder="Max"
              defaultValue={filters.maxPrice}
              className="h-11 w-full rounded-xl border border-line bg-white px-3"
            />
          </div>
          <button type="submit" className="mt-3 h-11 w-full rounded-full border border-navy font-semibold hover:bg-navy hover:text-ice">
            Apply price
          </button>
        </fieldset>
      </form>

      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          checked={filters.inStock}
          onChange={(e) => onChange({ inStock: e.target.checked ? '1' : null })}
          className="size-5 accent-navy"
        />
        In stock only
      </label>

      {hasFilters && (
        <button
          type="button"
          onClick={() => onChange({ brand: null, minPrice: null, maxPrice: null, inStock: null })}
          className="text-sm font-semibold underline underline-offset-4"
        >
          Clear all filters
        </button>
      )}
    </div>
  );
}