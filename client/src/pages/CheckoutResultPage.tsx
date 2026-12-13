import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, XCircle } from 'lucide-react';
import { apiGet } from '@/lib/api';
import { formatMoney } from '@/lib/money';
import { useMe } from '@/hooks/useAuth';
import { useCart } from '@/store/cart';
import type { CheckoutResult } from '@/types/checkout';
import SuccessMessage from '@/components/ui/SuccessMessage';

const TWO_MINUTES = 2 * 60_000;

export default function CheckoutResultPage() {
  const [params] = useSearchParams();
  // Paystack adds both ?reference= and ?trxref= to the return URL
  const reference = params.get('reference') ?? params.get('trxref') ?? '';
  const accessToken = params.get('t') ?? '';
  // After two minutes we stop asking and show "Still confirming"
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), TWO_MINUTES);
    return () => clearTimeout(timer);
  }, []);
  const queryClient = useQueryClient();
  const { data: me } = useMe();

  const result = useQuery({
    queryKey: ['checkout-result', reference, accessToken],
    queryFn: () => apiGet<{ data: CheckoutResult }>('/checkout/result', { reference, t: accessToken }),
    enabled: Boolean(reference),
    // Keep asking every 3s while it's pending, for up to 2 minutes
    refetchInterval: (q) =>
      q.state.data?.data.status === 'pending' && !timedOut ? 3000 : false,
  });

  const status = result.data?.data.status;
  const order = result.data?.data.order;

  // Empty the bag once, when the payment is confirmed
  useEffect(() => {
    if (status === 'successful') {
      useCart.getState().emptyItems();
      queryClient.removeQueries({ queryKey: ['cart-quote'] });
    }
  }, [status, queryClient]);

  const money = (minor: number) => (order ? formatMoney(minor, order.currency) : '');

  return (
    <div className="container-page flex justify-center py-12 lg:py-20">
      <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-card sm:p-8">
        {!reference || status === 'not_found' ? (
          <Message title="We couldn’t find that payment" text="The link may be incomplete. If you were charged, email us with your order reference." />
        ) : result.isPending || (status === 'pending' && !timedOut) ? (
          <div role="status" className="text-center">
            <Loader2 size={48} className="mx-auto animate-spin text-navy" aria-hidden="true" />
            <p className="mt-4 text-title font-semibold">Confirming your payment…</p>
            <p className="mt-2 text-muted">This usually takes a few seconds. Please don’t pay again.</p>
          </div>
        ) : status === 'pending' ? (
          <Message
            title="Still confirming"
            text={`We haven’t had final confirmation yet. We’ll email you as soon as we do. Your reference is ${order?.reference}. Please don’t pay again.`}
          />
        ) : status === 'successful' && order ? (
          <>
            <SuccessMessage title="Order confirmed">
              Thanks! We’ve emailed your receipt to <strong className="text-navy">{order.email}</strong>.
            </SuccessMessage>
            <p className="mt-6 text-center font-mono text-sm">Order {order.reference}</p>
            <ul className="mt-6 divide-y divide-line border-y border-line">
              {order.items.map((item, i) => (
                <li key={i} className="flex justify-between gap-4 py-3 text-sm">
                  <span>
                    {item.productName}
                    {item.variantName && <span className="text-muted"> · {item.variantName}</span>}
                    <span className="text-muted"> × {item.quantity}</span>
                  </span>
                  <span className="font-semibold">{money(item.lineTotal)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-1 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>{money(order.deliveryFee)}</dd></div>
              {order.discount > 0 && (
                <div className="flex justify-between text-success"><dt>Discount</dt><dd>−{money(order.discount)}</dd></div>
              )}
              <div className="flex justify-between pt-2 text-base font-semibold"><dt>Total paid</dt><dd>{money(order.total)}</dd></div>
            </dl>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/shop" className="flex h-12 items-center justify-center rounded-full bg-sky font-semibold sm:flex-1">
                Keep shopping
              </Link>
              {me?.data && (
                <Link to="/account" className="flex h-12 items-center justify-center rounded-full border border-navy font-semibold sm:flex-1">
                  Your account
                </Link>
              )}
            </div>
          </>
        ) : (
          <div className="text-center">
            <XCircle size={56} className="mx-auto text-error" aria-hidden="true" />
            <p className="mt-4 text-title font-semibold">
              {status === 'abandoned' ? 'Payment not completed' : 'Payment didn’t go through'}
            </p>
            <p className="mt-2 text-muted">You haven’t been charged. Your bag is still saved.</p>
            <Link to="/checkout" className="mt-6 inline-flex h-12 items-center rounded-full bg-sky px-6 font-semibold">
              Try again
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <div className="text-center">
      <p className="text-title font-semibold">{title}</p>
      <p className="mt-2 text-muted">{text}</p>
      <Link to="/" className="mt-6 inline-flex h-12 items-center rounded-full bg-sky px-6 font-semibold">Back to home</Link>
    </div>
  );
}