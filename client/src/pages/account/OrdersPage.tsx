import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { apiGet } from '@/lib/api';
import { formatMoney } from '@/lib/money';
import { TONE_CLASSES, formatDate, orderStatus } from '@/lib/orders';
import type { OrderListItem } from '@/types/order';
import ProductImage from '@/components/catalogue/ProductImage';
import ErrorState from '@/components/ui/ErrorState';

export default function OrdersPage() {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['my-orders'],
    queryFn: () => apiGet<{ data: OrderListItem[] }>('/account/orders'),
  });

  if (isPending) return <div className="h-40 animate-pulse rounded-card bg-surface" />;
  if (isError) return <ErrorState onRetry={() => refetch()} />;

  const orders = data.data;

  return (
    <div>
      <h2 className="text-title font-semibold">Orders</h2>
      {orders.length === 0 ? (
        <div className="mt-6 rounded-card bg-white p-8 text-center shadow-card">
          <p className="font-semibold">No orders yet</p>
          <Link to="/shop" className="mt-5 inline-flex h-12 items-center rounded-full bg-sky px-6 font-semibold">
            Start shopping
          </Link>
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {orders.map((o) => {
            const status = orderStatus(o);
            const unread = o.unreadReplies ?? 0;
            return (
              <li key={o.reference}>
                <Link
                  to={`/account/orders/${o.reference}`}
                  className={`flex items-center gap-4 rounded-card bg-white p-4 shadow-card transition hover:shadow-lift ${
                    unread ? 'ring-2 ring-[#e11d48]/30' : ''
                  }`}
                >
                  <div className="size-16 shrink-0 rounded-xl bg-surface">
                    <ProductImage src={o.imageUrl} alt="" className="size-full p-1.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm">{o.reference}</span>
                      {/* Support has replied and they haven't read it yet */}
                      {unread > 0 && (
                        <span className="rounded-full bg-[#e11d48] px-2 py-0.5 text-[11px] font-bold text-white">
                          {unread === 1 ? 'New reply' : `${unread} new replies`}
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-muted">
                      {formatDate(o.createdAt)} · {o.itemCount} {o.itemCount === 1 ? 'item' : 'items'} · {formatMoney(o.total, o.currency)}
                    </p>
                  </div>
                  <span className={`hidden rounded-full px-3 py-1 text-xs font-semibold sm:inline ${TONE_CLASSES[status.tone]}`}>
                    {status.label}
                  </span>
                  <ChevronRight size={20} className="shrink-0 text-muted" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}