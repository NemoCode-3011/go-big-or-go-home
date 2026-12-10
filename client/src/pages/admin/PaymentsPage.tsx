import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AdminTitle } from '@/components/admin/AdminLayout';
import { StatusPill } from '@/components/admin/StatusPill';
import { useCan } from '@/hooks/useAdmin';
import { usePaymentActions, usePaymentIssues, useRefunds, useRefundsNeeded } from '@/hooks/useAdminPayments';
import { ApiError } from '@/lib/api';
import { formatMoney } from '@/lib/money';
import type { PaymentIssue } from '@/types/admin';

type Tab = 'open' | 'needed' | 'refunds' | 'resolved';
const TABS: { value: Tab; label: string }[] = [
  { value: 'open', label: 'Open issues' },
  { value: 'needed', label: 'Refunds needed' },
  { value: 'refunds', label: 'Refunds' },
  { value: 'resolved', label: 'Resolved' },
];

// What each problem means, and what usually fixes it
const ISSUE_TEXT: Record<PaymentIssue['type'], { title: string; hint: string }> = {
  amount_mismatch: { title: 'Paid a different amount', hint: 'Refund the difference, or contact the customer.' },
  currency_mismatch: { title: 'Paid in a different currency', hint: 'Check in Paystack, then refund or confirm.' },
  stock_unavailable: { title: 'Paid, but items were out of stock', hint: 'Restock and ship, or refund the missing items.' },
  paid_after_failure: { title: 'Payment arrived after the order failed', hint: 'Fulfil the order, or refund it.' },
  duplicate_charge: { title: 'Charged twice', hint: 'Refund the extra payment.' },
  discount_over_limit: { title: 'Discount used over its limit', hint: 'Honour it, or contact the customer.' },
};

const day = (iso: string) => new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });
const errorText = (err: unknown) => (err instanceof ApiError ? err.message : 'Something went wrong. Try again.');

export default function PaymentsPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.value === params.get('tab'))?.value ?? 'open';

  return (
    <>
      <AdminTitle title="Payment issues" intro="Money that needs a decision: problems from checkout, and refunds." />
      <div role="tablist" aria-label="Payment views" className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {TABS.map((t) => (
          <button
            key={t.value}
            role="tab"
            aria-selected={tab === t.value}
            onClick={() => setParams(t.value === 'open' ? {} : { tab: t.value })}
            className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold ${tab === t.value ? 'bg-navy text-ice' : 'bg-white shadow-card hover:bg-ice'}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'open' && <Issues status="open" />}
      {tab === 'resolved' && <Issues status="resolved" />}
      {tab === 'needed' && <RefundsNeeded />}
      {tab === 'refunds' && <RefundsList />}
    </>
  );
}

function Issues({ status }: { status: 'open' | 'resolved' }) {
  const { data, isPending } = usePaymentIssues(status);
  const { resolve } = usePaymentActions();
  const can = useCan();
  const [resolving, setResolving] = useState<number | null>(null);
  const [note, setNote] = useState('');

  if (isPending) return <p className="text-muted">Loading…</p>;
  if (!data?.length) return <p className="rounded-2xl bg-white p-5 text-muted shadow-card">{status === 'open' ? 'No open payment issues. All clear.' : 'Nothing resolved yet.'}</p>;

  return (
    <ul className="grid gap-3">
      {data.map((issue) => {
        const text = ISSUE_TEXT[issue.type];
        return (
          <li key={issue.id} className="rounded-2xl bg-white p-5 shadow-card">
            <div className="flex flex-wrap items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{text.title}</p>
                <p className="text-sm text-muted">
                  <Link to={`/admin/orders/${issue.orderReference}`} className="font-mono hover:underline">{issue.orderReference}</Link>
                  {' · '}{issue.customerName} · {day(issue.createdAt)}
                </p>
              </div>
              <StatusPill status={issue.status} />
            </div>

            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-muted">Order total</dt><dd className="font-mono">{formatMoney(issue.orderTotal, issue.currency)}</dd>
              {issue.paidAmount !== null && (
                <><dt className="text-muted">Paid</dt><dd className="font-mono">{formatMoney(issue.paidAmount, issue.paidCurrency ?? issue.currency)}</dd></>
              )}
            </dl>

            {issue.status === 'open' ? (
              <>
                <p className="mt-3 text-sm">{text.hint}</p>
                {can('payments.write') && (resolving === issue.id ? (
                  <form
                    onSubmit={(e) => { e.preventDefault(); resolve.mutate({ id: issue.id, note: note.trim() }, { onSuccess: () => { setResolving(null); setNote(''); } }); }}
                    className="mt-3 flex flex-wrap gap-2"
                  >
                    <label className="sr-only" htmlFor={`note-${issue.id}`}>What did you do?</label>
                    <input id={`note-${issue.id}`} required minLength={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What did you do? e.g. refunded ₦12,000" className="h-10 min-w-60 flex-1 rounded-full border border-line px-4 text-sm" />
                    <button type="submit" disabled={resolve.isPending} className="h-10 rounded-full bg-sky px-4 text-sm font-semibold">Mark resolved</button>
                    <button type="button" onClick={() => setResolving(null)} className="h-10 rounded-full border border-line px-4 text-sm font-semibold">Cancel</button>
                  </form>
                ) : (
                  <button type="button" onClick={() => { setResolving(issue.id); setNote(''); }} className="mt-3 h-10 rounded-full border border-line px-4 text-sm font-semibold hover:border-navy">Resolve…</button>
                ))}
                {resolve.isError && resolving === issue.id && <p role="alert" className="mt-2 text-sm font-semibold text-[#9b1c1c]">{errorText(resolve.error)}</p>}
              </>
            ) : (
              <p className="mt-3 text-sm"><span className="text-muted">Resolved{issue.resolvedBy && ` by ${issue.resolvedBy}`}{issue.resolvedAt && ` on ${day(issue.resolvedAt)}`}:</span> {issue.resolutionNote}</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function RefundsNeeded() {
  const { data, isPending } = useRefundsNeeded();
  if (isPending) return <p className="text-muted">Loading…</p>;
  if (!data?.length) return <p className="rounded-2xl bg-white p-5 text-muted shadow-card">No cancelled orders waiting on a refund.</p>;

  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-white shadow-card">
      {data.map((r) => (
        <li key={r.orderReference}>
          <Link to={`/admin/orders/${r.orderReference}`} className="flex flex-wrap items-center gap-x-5 gap-y-1 px-5 py-4 hover:bg-[#f4f8fc]">
            <span className="w-40 font-mono text-sm font-medium">{r.orderReference}</span>
            <span className="min-w-0 flex-1 truncate text-sm">{r.customerName}</span>
            <span className="text-sm text-muted">Cancelled {day(r.cancelledAt)}</span>
            <span className="font-mono text-sm font-semibold">{formatMoney(r.paid - r.refunded, r.currency)} to refund</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function RefundsList() {
  const { data, isPending } = useRefunds();
  if (isPending) return <p className="text-muted">Loading…</p>;
  if (!data?.length) return <p className="rounded-2xl bg-white p-5 text-muted shadow-card">No refunds yet.</p>;

  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-white shadow-card">
      {data.map((r) => (
        <li key={r.reference}>
          <Link to={`/admin/orders/${r.orderReference}`} className="flex flex-wrap items-center gap-x-5 gap-y-1 px-5 py-4 hover:bg-[#f4f8fc]">
            <span className="w-40 font-mono text-sm font-medium">{r.orderReference}</span>
            <span className="min-w-0 flex-1 truncate text-sm text-muted">{r.reason}</span>
            <span className="text-sm text-muted">{day(r.createdAt)}</span>
            <span className="font-mono text-sm">{formatMoney(r.amount, r.currency)}</span>
            <StatusPill status={r.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}