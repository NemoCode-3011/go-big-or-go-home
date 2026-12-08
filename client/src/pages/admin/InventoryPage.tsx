import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { AdminTitle } from '@/components/admin/AdminLayout';
import { StatusPill } from '@/components/admin/StatusPill';
import { useInventory, useStockActions, useStockHistory } from '@/hooks/useAdminInventory';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { imageSrc } from '@/lib/adminImage';
import { ApiError } from '@/lib/api';
import type { AdjustReason, InventoryRow, StockFilter } from '@/types/admin';

const TABS: { value: StockFilter; label: string }[] = [
  { value: 'low', label: 'Low & out' },
  { value: 'out', label: 'Out of stock' },
  { value: 'all', label: 'All' },
];

const REASONS: { value: AdjustReason; label: string; question: string }[] = [
  { value: 'restock', label: 'Restock', question: 'How many arrived?' },
  { value: 'damaged', label: 'Damaged or lost', question: 'How many to remove?' },
  { value: 'correction', label: 'Count correction', question: "What's the real count?" },
];

const errorText = (err: unknown) => (err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
const when = (iso: string) => new Date(iso).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

const stockLabel = (row: InventoryRow) => (row.onHand === 0 ? 'out of stock' : row.onHand <= row.threshold ? 'low' : 'in stock');

export default function InventoryPage() {
  const [params, setParams] = useSearchParams();
  const filter = TABS.find((t) => t.value === params.get('filter'))?.value ?? 'low';
  const q = params.get('q') ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const update = (changes: Record<string, string | null>) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      return next;
    });

  const [search, setSearch] = useState(q);
  const debounced = useDebouncedValue(search.trim(), 300);
  useEffect(() => {
    if (debounced !== q) update({ q: debounced || null, page: null });
  }, [debounced]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = useInventory({ filter, q, page });
  const counts = list.data?.meta.counts;
  const pages = list.data ? Math.max(1, Math.ceil(list.data.meta.total / list.data.meta.pageSize)) : 1;
  const [openId, setOpenId] = useState<number | null>(null);

  return (
    <>
      <AdminTitle title="Inventory" intro="What's on the shelf, and what needs restocking." />

      <div role="tablist" aria-label="Stock level" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {TABS.map((t) => {
          const count = t.value === 'low' ? counts?.low : t.value === 'out' ? counts?.out : undefined;
          const active = t.value === filter;
          return (
            <button
              key={t.value}
              role="tab"
              aria-selected={active}
              onClick={() => update({ filter: t.value === 'low' ? null : t.value, page: null })}
              className={`flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition ${active ? 'bg-navy text-ice' : 'bg-white text-navy shadow-card hover:bg-ice'}`}
            >
              {t.label}
              {!!count && <span className={`rounded-full px-1.5 font-mono text-xs ${active ? 'bg-ice/20' : 'bg-sky/40'}`}>{count}</span>}
            </button>
          );
        })}
      </div>

      <label className="relative mt-4 block max-w-md">
        <span className="sr-only">Search stock</span>
        <Search size={18} className="absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Product or SKU" className="h-12 w-full rounded-full border border-line bg-white pr-5 pl-11 text-base" />
      </label>

      <section className={`mt-6 overflow-hidden rounded-2xl bg-white shadow-card transition-opacity ${list.isFetching && !list.isPending ? 'opacity-60' : ''}`}>
        {list.isPending ? (
          <p className="p-5 text-muted">Loading stock…</p>
        ) : list.isError ? (
          <p className="p-5 text-muted">Couldn't load stock. Refresh to try again.</p>
        ) : list.data.data.length === 0 ? (
          <p className="p-5 text-muted">{q ? `Nothing matches "${q}".` : filter === 'all' ? 'No products yet.' : 'Everything is well stocked.'}</p>
        ) : (
          <ul className="divide-y divide-line">
            {list.data.data.map((row) => (
              <li key={row.variantId}>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3">
                  <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#f4f8fc]">
                    {row.imageUrl && <img src={imageSrc(row.imageUrl)} alt="" loading="lazy" className="size-full object-contain mix-blend-multiply" />}
                  </div>
                  <div className="min-w-0 flex-1 basis-48">
                    <Link to={`/admin/products/${row.productId}`} className="block truncate font-semibold hover:underline">{row.productName}</Link>
                    <p className="truncate text-sm text-muted">{row.variantName} · <span className="font-mono">{row.sku}</span></p>
                  </div>
                  <div className="w-36 text-sm">
                    <p className="font-mono text-lg leading-none">{row.onHand - row.held}<span className="text-sm text-muted"> available</span></p>
                    <p className="mt-1 text-xs text-muted">{row.onHand} on hand{row.held > 0 && ` · ${row.held} held`}</p>
                  </div>
                  <span className="w-28"><StatusPill status={stockLabel(row)} /></span>
                  <button
                    type="button"
                    aria-expanded={openId === row.variantId}
                    onClick={() => setOpenId(openId === row.variantId ? null : row.variantId)}
                    className="h-10 rounded-full border border-line px-4 text-sm font-semibold hover:border-navy"
                  >
                    {openId === row.variantId ? 'Close' : 'Adjust'}
                  </button>
                </div>
                {openId === row.variantId && <StockPanel row={row} />}
              </li>
            ))}
          </ul>
        )}
      </section>

      {list.data && pages > 1 && (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-between text-sm">
          <button type="button" disabled={page <= 1} onClick={() => update({ page: page - 1 > 1 ? String(page - 1) : null })} className="h-10 rounded-full border border-line bg-white px-4 font-semibold disabled:opacity-40">Previous</button>
          <span className="text-muted">Page {page} of {pages}</span>
          <button type="button" disabled={page >= pages} onClick={() => update({ page: String(page + 1) })} className="h-10 rounded-full border border-line bg-white px-4 font-semibold disabled:opacity-40">Next</button>
        </nav>
      )}
    </>
  );
}

// Opens under a row: change the count, set the alert level, see what happened
function StockPanel({ row }: { row: InventoryRow }) {
  const { adjust, threshold } = useStockActions(row.variantId);
  const [reason, setReason] = useState<AdjustReason>('restock');
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const [alertAt, setAlertAt] = useState(String(row.threshold));
  const [showHistory, setShowHistory] = useState(false);
  const history = useStockHistory(row.variantId, showHistory);
  const question = REASONS.find((r) => r.value === reason)!.question;

  const onAdjust = (e: FormEvent) => {
    e.preventDefault();
    adjust.mutate(
      { reason, quantity: Number(quantity), note },
      { onSuccess: () => { setQuantity(''); setNote(''); } },
    );
  };

  const input = 'h-11 w-full rounded-xl border border-line bg-white px-3.5 text-base';

  return (
    <div className="grid gap-6 border-t border-line bg-[#f8fafd] px-5 py-5 lg:grid-cols-[minmax(0,1fr)_260px]">
      <form onSubmit={onAdjust} className="grid gap-3">
        <fieldset className="flex flex-wrap gap-2">
          <legend className="mb-2 text-sm font-semibold">Why is the stock changing?</legend>
          {REASONS.map((r) => (
            <label key={r.value} className={`flex h-10 cursor-pointer items-center rounded-full border px-4 text-sm font-semibold ${reason === r.value ? 'border-navy bg-navy text-ice' : 'border-line bg-white'}`}>
              <input type="radio" name={`reason-${row.variantId}`} value={r.value} checked={reason === r.value} onChange={() => setReason(r.value)} className="sr-only" />
              {r.label}
            </label>
          ))}
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-[180px_minmax(0,1fr)]">
          <div className="grid gap-1">
            <label className="text-sm font-semibold" htmlFor={`qty-${row.variantId}`}>{question}</label>
            <input id={`qty-${row.variantId}`} required type="number" inputMode="numeric" min={reason === 'correction' ? 0 : 1} step={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} className={`${input} font-mono`} />
          </div>
          <div className="grid gap-1">
            <label className="text-sm font-semibold" htmlFor={`note-${row.variantId}`}>Note <span className="font-normal text-muted">(optional)</span></label>
            <input id={`note-${row.variantId}`} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder={reason === 'restock' ? 'e.g. supplier invoice number' : ''} className={input} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={adjust.isPending} className="h-11 rounded-full bg-sky px-6 font-semibold disabled:opacity-60">
            {adjust.isPending ? 'Saving…' : 'Save change'}
          </button>
          <span className="text-sm text-muted">Currently {row.onHand} on hand.</span>
        </div>
        {adjust.isError && <p role="alert" className="text-sm font-semibold text-[#9b1c1c]">{errorText(adjust.error)}</p>}
        {adjust.isSuccess && <p role="status" className="text-sm font-semibold text-[#17663a]">Stock updated.</p>}
      </form>

      <div className="grid content-start gap-3">
        <form onSubmit={(e) => { e.preventDefault(); threshold.mutate(Number(alertAt)); }} className="grid gap-1">
          <label className="text-sm font-semibold" htmlFor={`alert-${row.variantId}`}>Warn me when it's down to</label>
          <div className="flex gap-2">
            <input id={`alert-${row.variantId}`} type="number" inputMode="numeric" min={0} step={1} required value={alertAt} onChange={(e) => setAlertAt(e.target.value)} className={`${input} font-mono`} />
            <button type="submit" disabled={threshold.isPending || Number(alertAt) === row.threshold} className="h-11 rounded-full border border-line bg-white px-4 text-sm font-semibold disabled:opacity-40">Set</button>
          </div>
          {threshold.isError && <p role="alert" className="text-sm font-semibold text-[#9b1c1c]">{errorText(threshold.error)}</p>}
        </form>

        <button type="button" onClick={() => setShowHistory((s) => !s)} aria-expanded={showHistory} className="text-left text-sm font-semibold underline">
          {showHistory ? 'Hide history' : 'Show history'}
        </button>
      </div>

      {showHistory && (
        <div className="lg:col-span-2">
          {history.isPending ? (
            <p className="text-sm text-muted">Loading history…</p>
          ) : !history.data?.length ? (
            <p className="text-sm text-muted">No stock changes yet.</p>
          ) : (
            <ul className="divide-y divide-line rounded-xl border border-line bg-white">
              {history.data.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-sm">
                  <span className={`w-14 font-mono font-medium ${m.change > 0 ? 'text-[#17663a]' : 'text-[#9b1c1c]'}`}>{m.change > 0 ? `+${m.change}` : m.change}</span>
                  <span className="w-24 font-semibold capitalize">{m.reason}</span>
                  <span className="min-w-0 flex-1 text-muted">
                    {m.orderReference ? <Link to={`/admin/orders/${m.orderReference}`} className="font-mono hover:underline">{m.orderReference}</Link> : m.note}
                    {m.staffName && ` · ${m.staffName}`}
                  </span>
                  <span className="text-xs text-muted">{when(m.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}