import { Check } from "lucide-react";
import { Link } from "react-router-dom";
import { formatMoney } from "@/lib/money";
import { formatPhone } from "@/lib/nigeria";
import {
  TONE_CLASSES,
  formatDate,
  formatDateTime,
  orderStatus,
} from "@/lib/orders";
import type { OrderDetail } from "@/types/order";
import ProductImage from "@/components/catalogue/ProductImage";
import OrderHelp from "@/components/order/OrderHelp";
import OrderReturns from "@/components/order/OrderReturns";
import { useOrderHelpActions } from "@/hooks/useOrderHelp";

type OrderDetailViewProps = {
  order: OrderDetail;
  accessToken?: string;
  onChanged?: () => void;
};

const card = "rounded-card bg-white p-5 shadow-card sm:p-6";

export default function OrderDetailView({
  order,
  accessToken,
  onChanged,
}: OrderDetailViewProps) {
  const money = (minor: number) => formatMoney(minor, order.currency);
  const status = orderStatus(order);
  const a = order.deliveryAddress;
  const { cancel } = useOrderHelpActions(
    order.reference,
    accessToken,
    onChanged,
  );
  // Each step is done when its date exists
  const steps = [
    { label: "Ordered", date: order.createdAt },
    { label: "Paid", date: order.paidAt },
    { label: "Shipped", date: order.shippedAt },
    { label: "Delivered", date: order.deliveredAt },
  ];

  return (
    <div className="space-y-6">
      <div
        className={`${card} flex flex-wrap items-center justify-between gap-3`}
      >
        <div>
          <p className="font-mono text-sm">{order.reference}</p>
          <p className="text-sm text-muted">
            Placed {formatDate(order.createdAt)}
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-sm font-semibold ${TONE_CLASSES[status.tone]}`}
        >
          {status.label}
        </span>
      </div>

      {/* Started checkout but didn't pay: let them finish while the stock is still held */}
           {/* Started checkout but didn't pay: finish paying, or cancel it */}
      {order.payUrl && !order.cancelledAt && (
        <div className={`${card} flex flex-wrap items-center justify-between gap-3`}>
          <p className="text-sm">
            This order isn't paid yet. Your items are held for 30 minutes from when you placed it.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={cancel.isPending}
              onClick={() => cancel.mutate()}
              className="rounded-full border border-line px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
            >
              {cancel.isPending ? 'Cancelling…' : 'Cancel order'}
            </button>
            <a
              href={order.payUrl}
              className="rounded-full bg-navy px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
            >
              Complete payment
            </a>
          </div>
          {cancel.isError && (
            <p role="alert" className="w-full text-sm font-semibold text-error">
              {cancel.error instanceof Error ? cancel.error.message : 'Something went wrong. Try again.'}
            </p>
          )}
        </div>
      )}

      {order.cancelledAt ? (
        <p className={`${card} text-error`}>
          This order was cancelled on {formatDate(order.cancelledAt)}.
          {order.paymentStatus === "successful" &&
            " Your refund is on its way."}
        </p>
      ) : (
        <section className={card} aria-label="Order progress">
          {/* Vertical on phones, horizontal from 640px */}
          <ol className="grid gap-4 sm:grid-cols-4">
            {steps.map((step) => (
              <li
                key={step.label}
                className="flex items-center gap-3 sm:flex-col sm:text-center"
              >
                <span
                  className={`grid size-9 shrink-0 place-items-center rounded-full border-2 ${
                    step.date
                      ? "border-success bg-success text-white"
                      : "border-line text-transparent"
                  }`}
                >
                  <Check size={16} strokeWidth={3} aria-hidden="true" />
                </span>
                <span className="text-sm">
                  <span className={step.date ? "font-semibold" : "text-muted"}>
                    {step.label}
                  </span>
                  {step.date && (
                    <span className="block text-xs text-muted">
                      {formatDateTime(step.date)}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ol>
          {order.trackingReference && (
            <p className="mt-5 text-sm">
              Tracking reference:{" "}
              <span className="font-mono font-semibold">
                {order.trackingReference}
              </span>
            </p>
          )}
        </section>
      )}

      <section className={card}>
        <h2 className="font-semibold">Items</h2>
        <ul className="mt-4 divide-y divide-line">
          {order.items.map((item, index) => (
            <li
              key={`${item.productName}-${item.variantName}-${index}`}
              className="flex items-center gap-4 py-3"
            >
              <div className="size-16 shrink-0 rounded-xl bg-surface">
                <ProductImage
                  src={item.imageUrl}
                  alt=""
                  className="size-full p-1.5"
                />
              </div>
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold">{item.productName}</p>
                <p className="text-muted">
                  {item.variantName && `${item.variantName} · `}
                  {item.quantity} × {money(item.unitPrice)}
                </p>
                {/* Once it has arrived, invite a review (the product page checks they qualify) */}
                {order.deliveredAt && !order.cancelledAt && item.productSlug && (
                  <Link to={`/p/${item.productSlug}#reviews`} className="mt-1 inline-block text-xs font-semibold text-navy underline">
                    Review this item
                  </Link>
                )}
              </div>
              <p className="font-semibold">{money(item.lineTotal)}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-1 border-t border-line pt-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted">Subtotal</dt>
            <dd>{money(order.subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">Delivery ({order.deliveryZone})</dt>
            <dd>{money(order.deliveryFee)}</dd>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between text-success">
              <dt>Discount ({order.discountCode})</dt>
              <dd>−{money(order.discount)}</dd>
            </div>
          )}
          <div className="flex justify-between pt-2 text-base font-semibold">
            <dt>Total</dt>
            <dd>{money(order.total)}</dd>
          </div>
        </dl>
      </section>

      <section className={card}>
        <h2 className="font-semibold">Delivery address</h2>
        <p className="mt-2 text-sm text-muted">
          {a.fullName}
          <br />
          {a.line1}
          {a.line2 && `, ${a.line2}`}
          <br />
          {a.city}, {a.state}
          <br />
          {formatPhone(a.phone)}
        </p>
      </section>

      {/* Returns (delivered orders only), then help and cancelling */}
      <OrderReturns order={order} token={accessToken} />
      <OrderHelp order={order} token={accessToken} onChanged={onChanged} />
    </div>
  );
}
