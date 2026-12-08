import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { AdminTitle } from '@/components/admin/AdminLayout';
import { StatusPill } from '@/components/admin/StatusPill';
import { useDiscounts, useToggleDiscount } from '@/hooks/useAdminDiscounts';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { describeDiscount } from '@/lib/discounts';

const day = (iso: string) => new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });

export default function PromotionsPage() {
  const [search, setSearch] = useState('');
  const q = useDebouncedValue(search.trim(), 300);
  const { data, isPending, isError } = useDiscounts(q);
  const toggle = useToggleDiscount();

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <AdminTitle title="Promotions" intro="Discount codes customers type at checkout." />
        <Link to="/admin/promotions/new" className="flex h-12 items-center gap-2 rounded-full bg-sky px-5 font-semibold">
          <Plus size={18} /> New code
        </Link>
      </div>

      <label className="relative block max-w-md">
        <span className="sr-only">Search codes</span>
        <Search size={18} className="absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Code" className="h-12 w-full rounded-full border border-line bg-white pr-5 pl-11 text-base uppercase placeholder:normal-case" />
      </label>

      <section className="mt-6 overflow-hidden rounded-2xl bg-white shadow-card">
        {isPending ? (
          <p className="p-5 text-muted">Loading codes…</p>
        ) : isError ? (
          <p className="p-5 text-muted">Couldn't load codes. Refresh to try again.</p>
        ) : data.length === 0 ? (
          <p className="p-5 text-muted">{q ? `No codes match "${q}".` : 'No discount codes yet.'}</p>
        ) : (
          <ul className="divide-y divide-line">
            {data.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4">
                <Link to={`/admin/promotions/${d.id}`} className="min-w-0 flex-1 basis-56 hover:underline">
                  <p className="font-mono font-semibold">{d.code}</p>
                  <p className="truncate text-sm text-muted">{describeDiscount(d)}</p>
                </Link>
                <span className="w-28 text-sm">
                  <span className="font-mono">{d.usedCount}</span>
                  <span className="text-muted">{d.usageLimit ? ` / ${d.usageLimit}` : ''} used</span>
                </span>
                <span className="w-36 text-sm text-muted">
                  {d.startsAt || d.endsAt ? `${d.startsAt ? day(d.startsAt) : 'Now'} – ${d.endsAt ? day(d.endsAt) : 'no end'}` : 'No dates'}
                </span>
                <span className="w-24"><StatusPill status={d.state} /></span>
                {/* Quick on/off, so a code can be stopped in one click */}
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    checked={d.isActive}
                    disabled={toggle.isPending}
                    onChange={(e) => toggle.mutate({ id: d.id, isActive: e.target.checked })}
                    className="size-4"
                  />
                  On
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}