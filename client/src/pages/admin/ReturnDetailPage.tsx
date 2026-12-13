import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { StatusPill } from '@/components/admin/StatusPill';
import { useCan } from '@/hooks/useAdmin';
import { useReturn, useReturnActions } from '@/hooks/useAdminReturns';
import { ApiError } from '@/lib/api';
import { formatMoney } from '@/lib/money';
import type { ReturnDetail } from '@/types/admin';
import { RETURN_LABELS } from '@/lib/adminLabels';

const card = 'rounded-2xl bg-white p-5 shadow-card sm:p-6';
const errorText = (err: unknown) => (err instanceof ApiError ? err.message : 'Something went wrong. Try again.');

export default function ReturnDetailPage() {
  const id = Number(useParams().id);
  const { data, isPending, isError } = useReturn(id);

  const back = (
    <Link to="/admin/returns" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-navy">
      <ArrowLeft size={16} /> Returns
    </Link>
  );
  if (!Number.isInteger(id) || isError) return <>{back}<p className="text-muted">Return not found.</p></>;
  if (isPending) return <>{back}<p className="text-muted">Loading…</p></>;

  const money = (minor: number) => formatMoney(minor, data.currency);
  const itemsTotal = data.items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);

  return (
    <>
      {back}
      <header className="mb-6 flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[36px] leading-none uppercase sm:text-[48px]">Return #{data.id}</h1>
          <p className="mt-2 text-muted">
            <Link to={`/admin/orders/${data.orderReference}`} className="font-mono hover:underline">{data.orderReference}</Link> · {data.customerName}
          </p>
        </div>
        <StatusPill status={data.status} />
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid content-start gap-6 lg:order-2">
          <NextStep ret={data} itemsTotal={itemsTotal} />
        </div>

        <div className="grid content-start gap-6 lg:order-1">
          <section className={card}>
            <h2 className="font-semibold">{RETURN_LABELS[data.reason] ?? data.reason}</h2>
            <p className="mt-2 text-sm whitespace-pre-line">{data.details}</p>
            {data.images.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {data.images.map((src, i) => (
                  <a key={src} href={src} target="_blank" rel="noreferrer">
                    <img src={src} alt={`Customer photo ${i + 1}`} className="size-28 rounded-xl object-cover" />
                  </a>
                ))}
              </div>
            )}
            {data.staffNote && <p className="mt-4 rounded-xl bg-[#f4f8fc] p-3 text-sm"><span className="font-semibold">Note sent to the customer:</span> {data.staffNote}</p>}
          </section>

          <section className={card}>
            <h2 className="font-semibold">Items</h2>
            <ul className="mt-3 divide-y divide-line text-sm">
              {data.items.map((i) => (
                <li key={i.orderItemId} className="flex items-center justify-between gap-3 py-2.5">
                  <span>{i.quantity} × {i.productName}{i.variantName && ` (${i.variantName})`}{i.restocked && <span className="ml-2 text-xs text-[#17663a]">back in stock</span>}</span>
                  <span className="font-mono">{money(i.unitPrice * i.quantity)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 flex justify-between border-t border-line pt-3 text-sm font-semibold"><span>Items total</span><span className="font-mono">{money(itemsTotal)}</span></p>
          </section>
        </div>
      </div>
    </>
  );
}

// The one thing to do next, depending on where the return is
function NextStep({ ret, itemsTotal }: { ret: ReturnDetail; itemsTotal: number }) {
  const can = useCan();
  const { approve, reject, receive, refund, decline } = useReturnActions(ret.id);
  const [note, setNote] = useState('');
  const [restock, setRestock] = useState<number[]>(ret.items.map((i) => i.orderItemId));
  // The store pays delivery back when it was our mistake; change of mind is items only
  const suggested = itemsTotal + (ret.reason === 'changed_mind' ? 0 : ret.deliveryFee);
  const [amount, setAmount] = useState(String(suggested / 100));
  const [outcome, setOutcome] = useState<'accept' | 'decline' | null>(null);
  const error = approve.error ?? reject.error ?? receive.error ?? refund.error ?? decline.error;

  if (!can('orders.write') || ['rejected', 'refunded', 'declined', 'refunding'].includes(ret.status)) return null;

  return (
    <section className={card}>
      <h2 className="font-semibold">Next step</h2>

      {ret.status === 'requested' && (
        <div className="mt-3 grid gap-3">
          <label className="text-sm font-semibold" htmlFor="ret-note">Note to the customer <span className="font-normal text-muted">(needed to reject)</span></label>
          <textarea id="ret-note" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className="rounded-xl border border-line px-3.5 py-2.5 text-base" />
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={approve.isPending} onClick={() => approve.mutate({ note: note.trim() || undefined })} className="h-11 rounded-full bg-sky px-5 font-semibold">Approve</button>
            <button type="button" disabled={reject.isPending} onClick={() => reject.mutate({ note: note.trim() })} className="h-11 rounded-full border border-[#f3c4c4] px-5 font-semibold text-[#9b1c1c]">Reject</button>
          </div>
          <p className="text-xs text-muted">Approving emails them your returns address. Nothing is refunded until you've checked the item.</p>
        </div>
      )}

      {ret.status === 'approved' && (
        <div className="mt-3 grid gap-3">
          <p className="text-sm">Waiting for the parcel. When it arrives, mark it received, then check it before deciding.</p>
          <button type="button" disabled={receive.isPending} onClick={() => receive.mutate({})} className="h-11 rounded-full bg-sky px-5 font-semibold">Mark received</button>
        </div>
      )}

      {ret.status === 'received' && (
        <div className="mt-3 grid gap-4">
          <p className="text-sm">Check the item, then choose the outcome.</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setOutcome('accept')} className={`h-10 flex-1 rounded-full border text-sm font-semibold ${outcome === 'accept' ? 'border-navy bg-navy text-ice' : 'border-line'}`}>Accept</button>
            <button type="button" onClick={() => setOutcome('decline')} className={`h-10 flex-1 rounded-full border text-sm font-semibold ${outcome === 'decline' ? 'border-navy bg-navy text-ice' : 'border-line'}`}>Decline</button>
          </div>

          {outcome === 'accept' && (
            can('payments.write') ? (
              <form onSubmit={(e) => { e.preventDefault(); refund.mutate({ amount: Math.round(Number(amount) * 100), restock }); }} className="grid gap-3">
                <fieldset className="grid gap-2">
                  <legend className="mb-1 text-sm font-semibold">Back in stock?</legend>
                  {ret.items.map((i) => (
                    <label key={i.orderItemId} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" className="size-4" checked={restock.includes(i.orderItemId)}
                        onChange={(e) => setRestock((r) => (e.target.checked ? [...r, i.orderItemId] : r.filter((x) => x !== i.orderItemId)))} />
                      {i.quantity} × {i.productName} is fine to sell again
                    </label>
                  ))}
                  <p className="text-xs text-muted">Untick anything faulty or damaged: it stays out of stock.</p>
                </fieldset>
                <label className="text-sm font-semibold" htmlFor="ret-amount">Refund ({ret.currency})</label>
                <input id="ret-amount" required inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="h-11 rounded-xl border border-line px-3.5 font-mono text-base" />
                <p className="text-xs text-muted">Suggested: items {ret.reason === 'changed_mind' ? 'only (change of mind)' : '+ the delivery fee (our mistake)' }.</p>
                <button type="submit" disabled={refund.isPending} className="h-11 rounded-full bg-[#9b1c1c] px-5 font-semibold text-white disabled:opacity-60">
                  {refund.isPending ? 'Sending to Paystack…' : 'Refund and close'}
                </button>
              </form>
            ) : (
              <p className="text-sm text-muted">Accepted refunds are sent by the owner. Leave it here and let them know.</p>
            )
          )}

          {outcome === 'decline' && (
            <div className="grid gap-3">
              <label className="text-sm font-semibold" htmlFor="ret-decline">What you found, and how it gets back to them</label>
              <textarea
                id="ret-decline"
                rows={4}
                minLength={10}
                maxLength={1000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. The screen is cracked from a fall, which isn't covered. We'll send it back via GIG Logistics; the fee is ₦3,500, payable by transfer to…"
                className="rounded-xl border border-line px-3.5 py-2.5 text-base"
              />
              <button type="button" disabled={decline.isPending} onClick={() => decline.mutate({ note: note.trim() })} className="h-11 rounded-full border border-[#f3c4c4] px-5 font-semibold text-[#9b1c1c]">
                {decline.isPending ? 'Saving…' : 'Decline and email the customer'}
              </button>
              <p className="text-xs text-muted">No refund is sent and nothing goes back in stock.</p>
            </div>
          )}
        </div>
      )}

      {error && <p role="alert" className="mt-3 text-sm font-semibold text-[#9b1c1c]">{errorText(error)}</p>}
    </section>
  );
}