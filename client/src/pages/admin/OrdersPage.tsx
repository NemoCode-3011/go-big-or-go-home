import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { AdminTitle } from '@/components/admin/AdminLayout';
import { OrderStatus } from '@/components/admin/StatusPill';
import { useAdminOrders } from '@/hooks/useAdminOrders';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { formatMoney } from '@/lib/money';
import type { OrderTab } from '@/types/admin';

const TABS: { value: OrderTab; label: string }[] = [
  { value: 'to_ship', label: 'To ship' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'all', label: 'All' },
];

const date = (iso: string) => new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });

export default function OrdersPage() {
  // Tab, search and page live in the URL, so Back works and a filtered list can be shared
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.value === params.get('tab'))?.value ?? 'to_ship';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const q = params.get('q') ?? '';

  const update = (changes: Record<string, string | null>) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      return next;
    });

  // The search box updates the URL a moment after typing stops, starting again from page 1
  const [search, setSearch] = useState(q);
  const debounced = useDebouncedValue(search.trim(), 300);
  useEffect(() => {
    if (debounced !== q) update({ q: debounced || null, page: null });
  }, [debounced]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data, isPending, isError, isFetching } = useAdminOrders({ tab, q, page });
  const counts = data?.meta.counts;
  const pages = data ? Math.max(1, Math.ceil(data.meta.total / data.meta.pageSize)) : 1;

  return (
    <>
      <AdminTitle title="Orders" intro="Ship what's paid, and keep customers posted." />

      {/* Tabs */}
      <div role="tablist" aria-label="Order status" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {TABS.map((t) => {
          const count = t.value === 'to_ship' ? counts?.toShip : t.value === 'shipped' ? counts?.shipped : undefined;
          const active = t.value === tab;
          return (
            <button
              key={t.value}
              role="tab"
              aria-selected={active}
              onClick={() => update({ tab: t.value === 'to_ship' ? null : t.value, page: null })}
              className={`flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition ${
                active ? 'bg-navy text-ice' : 'bg-white text-navy shadow-card hover:bg-ice'
              }`}
            >
              {t.label}
              {!!count && <span className={`rounded-full px-1.5 font-mono text-xs ${active ? 'bg-ice/20' : 'bg-sky/40'}`}>{count}</span>}
            </button>
          );
        })}
      </div>

      {/* Search */}
      <label className="relative mt-4 block max-w-md">
        <span className="sr-only">Search orders</span>
        <Search size={18} className="absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Reference, name or email"
          className="h-12 w-full rounded-full border border-line bg-white pr-5 pl-11 text-base"
        />
      </label>

      {/* List */}
      <section className={`mt-6 overflow-hidden rounded-2xl bg-white shadow-card transition-opacity ${isFetching && !isPending ? 'opacity-60' : ''}`}>
        {isPending ? (
          <p className="p-5 text-muted">Loading orders…</p>
        ) : isError ? (
          <p className="p-5 text-muted">Couldn't load orders. Refresh to try again.</p>
        ) : data.data.length === 0 ? (
          <p className="p-5 text-muted">
            {q ? `No orders match "${q}".` : tab === 'to_ship' ? 'Nothing waiting to ship. Nice.' : 'No orders here yet.'}
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {data.data.map((o) => (
              <li key={o.reference}>
                <Link to={`/admin/orders/${o.reference}`} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4 hover:bg-[#f4f8fc]">
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="font-mono text-sm font-medium">{o.reference}</p>
                    <p className="truncate text-sm text-muted">
                      {o.customerName} · {o.itemCount} {o.itemCount === 1 ? 'item' : 'items'}
                    </p>
                  </div>
                  <span className="w-28 text-sm text-muted">{date(o.createdAt)}</span>
                  <span className="w-28 font-mono text-sm sm:text-right">{formatMoney(o.totalKobo, 'NGN')}</span>
                  <span className="w-28 sm:text-right">
                    <OrderStatus paymentStatus={o.paymentStatus} fulfilmentStatus={o.fulfilmentStatus} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Paging */}
      {data && pages > 1 && (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-between text-sm">
          <button type="button" disabled={page <= 1} onClick={() => update({ page: page - 1 > 1 ? String(page - 1) : null })} className="h-10 rounded-full border border-line bg-white px-4 font-semibold disabled:opacity-40">
            Previous
          </button>
          <span className="text-muted">Page {page} of {pages}</span>
          <button type="button" disabled={page >= pages} onClick={() => update({ page: String(page + 1) })} className="h-10 rounded-full border border-line bg-white px-4 font-semibold disabled:opacity-40">
            Next
          </button>
        </nav>
      )}
    </>
  );
}