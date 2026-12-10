import { useState, type FormEvent } from 'react';
import { ApiError } from '@/lib/api';
import { formatMoney } from '@/lib/money';
import { formatDate } from '@/lib/orders';
import { useOrderReturns, useRequestReturn } from '@/hooks/useOrderHelp';
import type { OrderDetail, OrderReturn, ReturnReason } from '@/types/order';
import Button from '@/components/ui/Button';
import { PhotoPicker } from './OrderHelp';

const card = 'rounded-card bg-white p-5 shadow-card sm:p-6';

const REASONS: { value: ReturnReason; label: string; storeFault: boolean }[] = [
  { value: 'changed_mind', label: 'I changed my mind', storeFault: false },
  { value: 'damaged', label: 'It arrived damaged', storeFault: true },
  { value: 'wrong_item', label: 'I got the wrong item', storeFault: true },
  { value: 'not_as_described', label: "It's not as described", storeFault: true },
  { value: 'faulty', label: "It's faulty", storeFault: true },
];

const STATUS: Record<OrderReturn['status'], string> = {
  requested: "Requested: we'll get back to you within a working day",
  approved: 'Approved: please send it back (details in your email)',
  rejected: 'Not accepted',
  declined: 'Checked: not accepted. We’ll send it back to you (see the note below)',
  received: 'Received: we’re checking it',
  refunding: 'Being refunded',
  refunded: 'Checked and refunded',
};

// Only shown for delivered orders: request a return, and follow any already made
export default function OrderReturns({ order, token }: { order: OrderDetail; token?: string }) {
  const info = useOrderReturns(order.reference, token);
  if (order.fulfilmentStatus !== 'delivered' || !info.data) return null;

  const { window, items, returns } = info.data;
  const inProgress = returns.some((r) => ['requested', 'approved', 'received', 'refunding'].includes(r.status));
  const anyLeft = items.some((i) => i.returnable > 0);

  return (
    <section className={card}>
      <h2 className="font-semibold">Returns</h2>
      <p className="mt-1 text-sm text-muted">{window.message}</p>

      {returns.map((r) => (
        <div key={r.id} className="mt-4 rounded-2xl border border-line p-4 text-sm">
          <p className="font-semibold">{STATUS[r.status]}</p>
          <ul className="mt-2 text-muted">
            {r.items.map((i) => <li key={i.orderItemId}>{i.quantity} × {i.productName}{i.variantName && ` (${i.variantName})`}</li>)}
          </ul>
          {r.staffNote && <p className="mt-2"><span className="font-semibold">From us:</span> {r.staffNote}</p>}
          <p className="mt-2 text-xs text-muted">Requested {formatDate(r.createdAt)}</p>
        </div>
      ))}

      {window.open && !inProgress && anyLeft && <ReturnForm order={order} token={token} items={items} />}
    </section>
  );
}

function ReturnForm({ order, token, items }: { order: OrderDetail; token?: string; items: { orderItemId: number; productName: string; variantName: string; unitPrice: number; returnable: number }[] }) {
  const request = useRequestReturn(order.reference, token);
  const [open, setOpen] = useState(false);
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [reason, setReason] = useState<ReturnReason>('damaged');
  const [details, setDetails] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);

  const chosen = Object.entries(quantities).filter(([, q]) => q > 0).map(([id, q]) => ({ orderItemId: Number(id), quantity: q }));
  const storeFault = REASONS.find((r) => r.value === reason)!.storeFault;

  if (!open) {
    return <button type="button" onClick={() => setOpen(true)} className="mt-4 text-sm font-semibold underline">Return an item</button>;
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    request.mutate({ reason, details: details.trim(), items: chosen, photos });
  };

  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-4 border-t border-line pt-4">
      <fieldset>
        <legend className="text-sm font-semibold">What are you returning?</legend>
        <ul className="mt-2 space-y-2">
          {items.filter((i) => i.returnable > 0).map((i) => (
            <li key={i.orderItemId} className="flex items-center gap-3 text-sm">
              <label className="min-w-0 flex-1" htmlFor={`rq-${i.orderItemId}`}>
                {i.productName}{i.variantName && ` (${i.variantName})`}
                <span className="block text-xs text-muted">{formatMoney(i.unitPrice, order.currency)} each</span>
              </label>
              <select
                id={`rq-${i.orderItemId}`}
                value={quantities[i.orderItemId] ?? 0}
                onChange={(e) => setQuantities((q) => ({ ...q, [i.orderItemId]: Number(e.target.value) }))}
                className="h-10 rounded-xl border border-line bg-white px-2"
              >
                {Array.from({ length: i.returnable + 1 }, (_, n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </li>
          ))}
        </ul>
      </fieldset>

      <div className="grid gap-1">
        <label className="text-sm font-semibold" htmlFor="rq-reason">Why?</label>
        <select id="rq-reason" value={reason} onChange={(e) => setReason(e.target.value as ReturnReason)} className="h-12 rounded-xl border border-line bg-white px-3 text-base">
          {REASONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
        {/* The policy, said plainly before they send it */}
        <p className="text-xs text-muted">
          {storeFault
            ? "That's on us: we cover the return delivery and refund your delivery fee too."
            : 'Items must be unopened and in their original packaging. Return delivery is at your cost.'}
        </p>
      </div>

      <div className="grid gap-1">
        <label className="text-sm font-semibold" htmlFor="rq-details">Tell us more</label>
        <textarea id="rq-details" required minLength={5} maxLength={2000} rows={3} value={details} onChange={(e) => setDetails(e.target.value)} className="rounded-xl border border-line px-3.5 py-3 text-base" />
      </div>

      <PhotoPicker photos={photos} onChange={setPhotos} />

      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={request.isPending} disabled={chosen.length === 0}>Request return</Button>
        <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
      {request.isError && (
        <p role="alert" className="text-sm font-semibold text-error">
          {request.error instanceof ApiError ? request.error.message : 'Something went wrong. Try again.'}
        </p>
      )}
    </form>
  );
}