import { Link } from 'react-router-dom';
import { formatMoney } from '@/lib/money';
import { useCan, useOverview } from '@/hooks/useAdmin';
import { AdminTitle } from '@/components/admin/AdminLayout';
import type { Overview } from '@/types/admin';

const naira = (kobo: number) => formatMoney(kobo, 'NGN');

export default function OverviewPage() {
  const { data, isPending, isError, refetch } = useOverview();
  const can = useCan();

  if (isPending) return <AdminTitle title="Overview" intro="Loading…" />;
  if (isError) {
    return (
      <>
        <AdminTitle title="Overview" />
        <p className="text-muted">Couldn't load the overview.</p>
        <button type="button" onClick={() => refetch()} className="mt-2 font-semibold underline">Try again</button>
      </>
    );
  }

  const { today, attention, newsletter } = data;
  const seesMoney = today.revenueKobo !== null;

  return (
    <>
      <AdminTitle title="Overview" intro="Today in Lagos, and what needs doing." />

      {/* The numbers */}
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label="Paid orders today" value={String(today.orders)} />
        {seesMoney && <Stat label="Revenue today" value={naira(today.revenueKobo!)} />}
        {seesMoney && <Stat label="Average order" value={today.orders ? naira(Math.round(today.revenueKobo! / today.orders)) : '—'} />}
        {newsletter && <Stat label="New subscribers (7 days)" value={String(newsletter.newThisWeek)} />}
      </ul>

      {/* Needs attention: each one is a shortcut to the section that deals with it */}
      <h2 className="mt-10 mb-3 font-semibold">Needs attention</h2>
      <ul className="grid gap-3 sm:grid-cols-3">
        <Alert label="Orders to ship" count={attention.toShip} to="/admin/orders" />
        {can('payments.view') && <Alert label="Payment issues" count={attention.openPaymentIssues} to="/admin/payments" tone="danger" />}
        <Alert label="Low on stock" count={attention.lowStock} to="/admin/inventory" />
      </ul>

      <div className="mt-10 grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <SalesChart days={data.days} seesMoney={seesMoney} />
        <LowStock items={data.lowStock} />
      </div>

      <LatestOrders orders={data.latestOrders} />
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <li className="rounded-2xl bg-white p-5 shadow-card">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-2 font-mono text-2xl font-medium sm:text-3xl">{value}</p>
    </li>
  );
}

function Alert({ label, count, to, tone = 'warn' }: { label: string; count: number; to: string; tone?: 'warn' | 'danger' }) {
  const hot = count > 0;
  const color = !hot ? 'bg-white' : tone === 'danger' ? 'bg-[#ffe8e8]' : 'bg-[#fff4d6]';
  return (
    <li>
      <Link to={to} className={`flex items-center justify-between rounded-2xl p-5 shadow-card transition hover:-translate-y-0.5 ${color}`}>
        <span className="font-semibold">{label}</span>
        <span className="font-mono text-2xl">{count}</span>
      </Link>
    </li>
  );
}

// 14 bars drawn with plain CSS heights, no chart library. A hidden table gives
// screen readers the same numbers.
function SalesChart({ days, seesMoney }: { days: Overview['days']; seesMoney: boolean }) {
  const value = (d: Overview['days'][number]) => (seesMoney ? (d.revenueKobo ?? 0) : d.orders);
  const max = Math.max(...days.map(value), 1);
  const label = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });

  return (
    <section className="rounded-2xl bg-white p-5 shadow-card">
      <h2 className="font-semibold">{seesMoney ? 'Revenue' : 'Paid orders'}, last 14 days</h2>
      <div aria-hidden="true" className="mt-6 flex h-44 items-end gap-1.5">
        {days.map((d) => (
          <div key={d.day} className="group relative flex h-full flex-1 items-end">
            <div
              className="w-full rounded-t-md bg-sky transition group-hover:bg-navy"
              style={{ height: `${Math.max((value(d) / max) * 100, value(d) ? 4 : 1)}%` }}
            />
            <span className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 rounded-md bg-navy px-2 py-1 text-xs whitespace-nowrap text-ice opacity-0 group-hover:opacity-100">
              {label(d.day)}: {seesMoney ? naira(d.revenueKobo ?? 0) : `${d.orders} orders`}
            </span>
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="mt-2 flex justify-between text-xs text-muted">
        <span>{label(days[0].day)}</span>
        <span>Today</span>
      </div>
      <table className="sr-only">
        <caption>{seesMoney ? 'Revenue' : 'Paid orders'} per day</caption>
        <tbody>
          {days.map((d) => (
            <tr key={d.day}><th>{label(d.day)}</th><td>{seesMoney ? naira(d.revenueKobo ?? 0) : d.orders}</td></tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function LowStock({ items }: { items: Overview['lowStock'] }) {
  return (
    <section className="rounded-2xl bg-white p-5 shadow-card">
      <h2 className="font-semibold">Lowest stock</h2>
      {items.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Everything is well stocked.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {items.map((i) => (
            <li key={i.variantId} className="flex items-center justify-between gap-3 py-3">
              <Link to={`/p/${i.slug}`} className="min-w-0 hover:underline">
                <p className="truncate text-sm font-semibold">{i.productName}</p>
                <p className="truncate text-xs text-muted">{i.variantName} · {i.sku}</p>
              </Link>
              <span className={`shrink-0 rounded-full px-2.5 py-1 font-mono text-xs ${i.stock === 0 ? 'bg-[#ffe8e8] text-[#9b1c1c]' : 'bg-[#fff4d6] text-[#7a5200]'}`}>
                {i.stock === 0 ? 'Sold out' : `${i.stock} left`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const STATUS_STYLE: Record<string, string> = {
  successful: 'bg-[#e3f6ea] text-[#17663a]',
  pending: 'bg-[#eef2f7] text-muted',
  processing: 'bg-[#e3efff] text-[#1d4ed8]',
  shipped: 'bg-[#e3efff] text-[#1d4ed8]',
  delivered: 'bg-[#e3f6ea] text-[#17663a]',
  refunded: 'bg-[#fff4d6] text-[#7a5200]',
  cancelled: 'bg-[#ffe8e8] text-[#9b1c1c]',
};

function StatusPill({ status }: { status: string }) {
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${STATUS_STYLE[status] ?? 'bg-[#eef2f7]'}`}>{status}</span>;
}

function LatestOrders({ orders }: { orders: Overview['latestOrders'] }) {
  return (
    <section className="mt-6 rounded-2xl bg-white p-5 shadow-card">
      <h2 className="font-semibold">Latest orders</h2>
      {orders.length === 0 ? (
        <p className="mt-4 text-sm text-muted">No orders yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {orders.map((o) => (
            <li key={o.reference} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-[150px_minmax(0,1fr)_auto_auto_auto]">
              <span className="font-mono text-sm font-medium">{o.reference}</span>
              <span className="truncate text-sm text-muted sm:text-navy">{o.customerName}</span>
              <span className="font-mono text-sm">{formatMoney(o.totalKobo, 'NGN')}</span>
              <StatusPill status={o.paymentStatus} />
              <StatusPill status={o.fulfilmentStatus} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}