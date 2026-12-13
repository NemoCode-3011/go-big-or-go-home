import { useState, type ReactNode } from 'react';
import type { BrandFacet, SpecFacet } from '@/types/catalogue';
import { formatSpecValue } from '@/lib/specs';

export type Filters = {
  brands: string[];
  minPrice: string;
  maxPrice: string;
  inStock: boolean;
  specs: Record<string, string[]>; // e.g. { panel_type: ['OLED'] }
};

type FilterPanelProps = {
  brands: BrandFacet[];
  specs: SpecFacet[];
  filters: Filters;
  onChange: (changes: Record<string, string | null>) => void; // null removes that URL param
};

const SHOW_FIRST = 6; // long lists show 6 values, then "Show all"

export default function FilterPanel({ brands, specs, filters, onChange }: FilterPanelProps) {
  const toggleBrand = (slug: string) => {
    const next = filters.brands.includes(slug) ? filters.brands.filter((b) => b !== slug) : [...filters.brands, slug];
    onChange({ brand: next.length ? next.join(',') : null });
  };

  // Spec values go in the URL joined with "|", since some values contain commas
  const toggleSpec = (slug: string, value: string) => {
    const current = filters.specs[slug] ?? [];
    const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
    onChange({ [`spec_${slug}`]: next.length ? next.join('|') : null });
  };

  return (
    <div className="divide-y divide-line">
      <Section title="Availability">
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={filters.inStock}
            onChange={(e) => onChange({ inStock: e.target.checked ? '1' : null })}
            className="size-5 accent-navy"
          />
          <span className="font-medium">In stock only</span>
        </label>
      </Section>

      <Section title="Price">
        <PriceRange min={filters.minPrice} max={filters.maxPrice} onApply={(minPrice, maxPrice) => onChange({ minPrice, maxPrice })} />
      </Section>

      {brands.length > 1 && (
        <Section title="Brand">
          <CheckList
            options={brands.map((b) => ({ value: b.slug, label: b.name, count: b.count }))}
            selected={filters.brands}
            onToggle={toggleBrand}
          />
        </Section>
      )}

      {specs.map((spec) => (
        <Section key={spec.slug} title={spec.name}>
          <CheckList
            options={spec.values.map((v) => ({ value: v.value, label: formatSpecValue(v.value, spec.unit), count: v.count }))}
            selected={filters.specs[spec.slug] ?? []}
            onToggle={(value) => toggleSpec(spec.slug, value)}
          />
        </Section>
      ))}
    </div>
  );
}

// A collapsible group. <details> gives open/close, keyboard support and screen-reader
// announcements for free, with no state to manage.
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details open className="group py-4 first:pt-0">
      <summary className="flex cursor-pointer list-none items-center justify-between font-semibold [&::-webkit-details-marker]:hidden">
        {title}
        <span aria-hidden="true" className="text-xl leading-none text-muted transition-transform group-open:rotate-45">+</span>
      </summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}

type Option = { value: string; label: string; count: number };

function CheckList({ options, selected, onToggle }: { options: Option[]; selected: string[]; onToggle: (value: string) => void }) {
  const [showAll, setShowAll] = useState(false);
  // Selected values always stay visible, even when they're past the first six
  const visible = showAll ? options : options.filter((o, i) => i < SHOW_FIRST || selected.includes(o.value));

  return (
    <>
      <ul className="space-y-0.5">
        {visible.map((o) => (
          <li key={o.value}>
            <label className="flex min-h-10 cursor-pointer items-center gap-3">
              <input type="checkbox" checked={selected.includes(o.value)} onChange={() => onToggle(o.value)} className="size-5 shrink-0 accent-navy" />
              <span className="min-w-0 flex-1 truncate">{o.label}</span>
              <span className="text-sm text-muted tabular-nums">{o.count}</span>
            </label>
          </li>
        ))}
      </ul>
      {options.length > SHOW_FIRST && (
        <button type="button" onClick={() => setShowAll((s) => !s)} className="mt-2 text-sm font-semibold underline underline-offset-4">
          {showAll ? 'Show fewer' : `Show all (${options.length})`}
        </button>
      )}
    </>
  );
}

// Min/max price in naira. Applies when you press Enter or leave the box, not on every keystroke.
function PriceRange({ min, max, onApply }: { min: string; max: string; onApply: (min: string | null, max: string | null) => void }) {
  const [lo, setLo] = useState(min);
  const [hi, setHi] = useState(max);

  // If the URL changes elsewhere (a chip removed, "Clear all"), show that here too
  const [lastRange, setLastRange] = useState({ min, max });
  if (lastRange.min !== min || lastRange.max !== max) {
    setLastRange({ min, max });
    setLo(min);
    setHi(max);
  }

  const apply = () => {
    if (lo === min && hi === max) return; // nothing changed, so don't reload
    onApply(lo || null, hi || null);
  };

  const input = 'h-11 w-full min-w-0 rounded-full border border-line bg-white px-4 text-base';
  return (
    <div
      className="flex items-center gap-2"
      onBlur={apply}
      onKeyDown={(e) => {
        if (e.key === 'Enter') apply();
      }}
    >
      <label className="sr-only" htmlFor="price-min">Minimum price in naira</label>
      <input id="price-min" inputMode="numeric" placeholder="₦ Min" value={lo} onChange={(e) => setLo(e.target.value.replace(/\D/g, ''))} className={input} />
      <span aria-hidden="true" className="text-muted">–</span>
      <label className="sr-only" htmlFor="price-max">Maximum price in naira</label>
      <input id="price-max" inputMode="numeric" placeholder="₦ Max" value={hi} onChange={(e) => setHi(e.target.value.replace(/\D/g, ''))} className={input} />
    </div>
  );
}