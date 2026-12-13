import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { apiGet } from '@/lib/api';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { gameTitle } from '@/lib/platforms';
import type { ProductListResponse } from '@/types/catalogue';
import ProductImage from '@/components/catalogue/ProductImage';
import Price from '@/components/catalogue/Price';

type SearchBoxProps = { className?: string; frosted?: boolean };

export default function SearchBox({ className = '', frosted = false }: SearchBoxProps) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1); // which suggestion the arrow keys are on (-1 = none)
  const formRef = useRef<HTMLFormElement>(null);
  const listId = useId();

  const term = useDebouncedValue(text.trim(), 250);
  const { data, isFetching } = useQuery({
    queryKey: ['search-suggest', term],
    queryFn: () => apiGet<ProductListResponse>('/products', { q: term, limit: 6 }),
    enabled: term.length >= 2, // one letter matches nearly everything, so wait for two
    staleTime: 60_000,
    placeholderData: keepPreviousData, // keep the last list on screen while the next one loads
  });
  const results = term.length >= 2 ? (data?.data ?? []) : [];
  const showPanel = open && term.length >= 2;

  // Leaving the page (by picking a suggestion or searching) clears and closes the box
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
    setText('');
    setActive(-1);
  }

  // Clicking anywhere outside closes the suggestions
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!formRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const searchAll = () => {
    const q = text.trim();
    if (!q) return;
    setOpen(false);
    navigate(`/search?q=${encodeURIComponent(q)}`);
  };

  // Enter opens the highlighted suggestion, or runs a full search if none is highlighted
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (active >= 0 && results[active]) navigate(`/p/${results[active].slug}`);
    else searchAll();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setOpen(false);
      setActive(-1);
      return;
    }
    if (!showPanel || results.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (i + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i <= 0 ? results.length - 1 : i - 1));
    }
  };

  return (
    <form
      ref={formRef}
      role="search"
      onSubmit={onSubmit}
      className={`relative h-11 items-center rounded-full border border-line pr-1 pl-4 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-navy ${
        frosted ? 'bg-white/70 backdrop-blur' : 'bg-white'
      } ${className}`}
    >
      <label htmlFor="nav-search" className="sr-only">Search products</label>
      <input
        id="nav-search"
        type="search"
        autoComplete="off"
        placeholder="Search for gear…"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        // The combobox pattern: tells screen readers this box has a list of suggestions,
        // whether it's showing, and which one the arrow keys are on
        role="combobox"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        className="w-full bg-transparent outline-none placeholder:text-muted"
      />
      <button type="submit" aria-label="Search" className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-navy/5">
        <Search size={20} />
      </button>

      {showPanel && (
        <div className="absolute top-full right-0 z-50 mt-2 w-95 max-w-[90vw] rounded-2xl border border-line bg-white p-2 shadow-lift">
          {results.length > 0 ? (
            <ul id={listId} role="listbox" aria-label="Suggestions">
              {results.map((p, i) => {
                const isGame = p.platforms.length > 0;
                return (
                  <li key={p.id} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
                    <Link
                      to={`/p/${p.slug}`}
                      onMouseEnter={() => setActive(i)}
                      className={`flex items-center gap-3 rounded-xl p-2 ${i === active ? 'bg-surface' : ''}`}
                    >
                      <div className="size-12 shrink-0 overflow-hidden rounded-lg bg-surface">
                        <ProductImage src={p.imageUrl} alt="" fit={isGame ? 'cover' : 'contain'} className={`size-full ${isGame ? '' : 'p-1'}`} />
                      </div>
                      <div className="min-w-0 text-sm">
                        <p className="truncate font-semibold">{isGame ? gameTitle(p.name) : p.name}</p>
                        <Price kobo={p.minPriceKobo} compareAtKobo={p.compareAtPriceKobo} from={p.minPriceKobo !== p.maxPriceKobo} />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p id={listId} className="px-3 py-4 text-sm text-muted">{isFetching ? 'Searching…' : `No matches for "${term}"`}</p>
          )}
          <button type="button" onClick={searchAll} className="mt-1 block w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold hover:bg-surface">
            See all results for "{text.trim()}" →
          </button>
        </div>
      )}
    </form>
  );
}