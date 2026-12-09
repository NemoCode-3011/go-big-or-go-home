import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { OrderStatus, StatusPill } from "@/components/admin/StatusPill";
import { useCan } from "@/hooks/useAdmin";
import { useAdminOrder, useOrderStep } from "@/hooks/useAdminOrders";
import { ApiError } from "@/lib/api";
import { formatMoney } from "@/lib/money";
import type { AdminOrderDetail, OrderHistoryEntry } from "@/types/admin";
import RefundPanel from "@/components/admin/RefundPanel";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
const errorText = (err: unknown) =>
  err instanceof ApiError ? err.message : "Something went wrong. Try again.";
const card = "rounded-2xl bg-white p-5 shadow-card sm:p-6";
const input = "h-12 w-full rounded-full border border-line px-5 text-base";

// Suggestions only: staff can type any courier
const COURIERS = [
  "GIG Logistics",
  "DHL",
  "Kwik Delivery",
  "Topship",
  "Red Star Express",
  "Own rider",
];

export default function OrderDetailPage() {
  const { reference = "" } = useParams();
  const { data, isPending, isError } = useAdminOrder(reference);
  const can = useCan();

  const back = (
    <Link
      to="/admin/orders"
      className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-navy"
    >
      <ArrowLeft size={16} /> Orders
    </Link>
  );

  if (isPending)
    return (
      <>
        {back}
        <p className="text-muted">Loading order…</p>
      </>
    );
  if (isError)
    return (
      <>
        {back}
        <p className="text-muted">Order not found.</p>
      </>
    );

  const { order, history } = data;
  const money = (minor: number) => formatMoney(minor, order.currency);
  const refundNeeded =
    order.paymentStatus === "successful" &&
    order.fulfilmentStatus === "cancelled";

  return (
    <>
      {back}
      <header className="mb-6 flex flex-wrap items-end gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[36px] leading-[.9] uppercase sm:text-[52px]">
            {order.reference}
          </h1>
          <p className="mt-2 text-muted">Placed {when(order.createdAt)}</p>
        </div>
        <OrderStatus
          paymentStatus={order.paymentStatus}
          fulfilmentStatus={order.fulfilmentStatus}
        />
      </header>

      {refundNeeded && (
        <p
          role="status"
          className="mb-6 rounded-2xl bg-[#ffe8e8] p-5 text-[#9b1c1c]"
        >
          <strong>Refund needed.</strong> Refund {money(order.total)} in your
          Paystack dashboard
          {order.paymentReference && (
            <>
              {" "}
              (payment reference{" "}
              <span className="font-mono">{order.paymentReference}</span>)
            </>
          )}
          .
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* On phones the next step comes first; on desktop it sits in the right column */}
        {/* On phones the next step comes first; on desktop it sits in the right column */}
        <div className="grid content-start gap-6 lg:order-2">
          {can("orders.write") && <NextStep order={order} />}
          <Customer order={order} />
          <Payment order={order} />
          {can("payments.view") && (
            <RefundPanel orderReference={order.reference} />
          )}
        </div>

        <div className="grid content-start gap-6 lg:order-1">
          <Items order={order} money={money} />
          <Timeline order={order} history={history} />
        </div>
      </div>
    </>
  );
}

// The one thing to do next, depending on where the order is
function NextStep({ order }: { order: AdminOrderDetail }) {
  const step = useOrderStep(order.reference);
  const [ship, setShip] = useState({ courier: "", trackingReference: "" });
  const [confirm, setConfirm] = useState<"deliver" | "cancel" | null>(null);
  const [reason, setReason] = useState("");

  const waitingToShip =
    order.paymentStatus === "successful" &&
    order.fulfilmentStatus === "processing";
  const onTheWay = order.fulfilmentStatus === "shipped";
  if (!waitingToShip && !onTheWay) return null;

  const onShip = (e: FormEvent) => {
    e.preventDefault();
    step.mutate({
      step: "ship",
      body: {
        courier: ship.courier.trim(),
        trackingReference: ship.trackingReference.trim(),
      },
    });
  };

  return (
    <section className={card}>
      <h2 className="font-semibold">Next step</h2>

      {waitingToShip && (
        <>
          <form onSubmit={onShip} className="mt-4 grid gap-3">
            <label className="text-sm font-semibold" htmlFor="courier">
              Courier
            </label>
            <input
              id="courier"
              list="couriers"
              required
              minLength={2}
              value={ship.courier}
              onChange={(e) => setShip({ ...ship, courier: e.target.value })}
              className={input}
            />
            <datalist id="couriers">
              {COURIERS.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>

            <label className="text-sm font-semibold" htmlFor="tracking">
              Tracking number
            </label>
            <input
              id="tracking"
              required
              minLength={3}
              value={ship.trackingReference}
              onChange={(e) =>
                setShip({ ...ship, trackingReference: e.target.value })
              }
              className={`${input} font-mono`}
            />

            <button
              type="submit"
              disabled={step.isPending}
              className="mt-1 h-12 rounded-full bg-sky px-6 font-semibold disabled:opacity-60"
            >
              {step.isPending ? "Saving…" : "Mark as shipped"}
            </button>
            <p className="text-xs text-muted">
              The customer gets an email with the tracking number.
            </p>
          </form>

          {/* Cancelling takes two clicks, and says what will happen */}
          <div className="mt-5 border-t border-line pt-5">
            {confirm === "cancel" ? (
              <div className="grid gap-3">
                <label className="text-sm font-semibold" htmlFor="reason">
                  Reason (only staff see this)
                </label>
                <textarea
                  id="reason"
                  rows={2}
                  maxLength={300}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="rounded-2xl border border-line px-4 py-3 text-base"
                />
                <p className="text-sm text-muted">
                  The items go back into stock and the customer is emailed that
                  they'll be refunded.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={step.isPending}
                    onClick={() =>
                      step.mutate(
                        {
                          step: "cancel",
                          body: reason.trim() ? { reason: reason.trim() } : {},
                        },
                        { onSuccess: () => setConfirm(null) },
                      )
                    }
                    className="h-10 rounded-full bg-[#9b1c1c] px-4 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    Cancel order
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirm(null)}
                    className="h-10 rounded-full border border-line px-4 text-sm font-semibold"
                  >
                    Keep order
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirm("cancel")}
                className="text-sm font-semibold text-[#9b1c1c] hover:underline"
              >
                Cancel this order…
              </button>
            )}
          </div>
        </>
      )}

      {onTheWay && (
        <div className="mt-4 grid gap-3">
          <p className="text-sm">
            With <strong>{order.courier}</strong>, tracking{" "}
            <span className="font-mono">{order.trackingReference}</span>
          </p>
          {confirm === "deliver" ? (
            <>
              <p className="text-sm text-muted">
                This emails the customer and starts their 7-day returns window.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={step.isPending}
                  onClick={() =>
                    step.mutate(
                      { step: "deliver" },
                      { onSuccess: () => setConfirm(null) },
                    )
                  }
                  className="h-10 rounded-full bg-sky px-4 text-sm font-semibold disabled:opacity-60"
                >
                  Yes, it's delivered
                </button>
                <button
                  type="button"
                  onClick={() => setConfirm(null)}
                  className="h-10 rounded-full border border-line px-4 text-sm font-semibold"
                >
                  Not yet
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirm("deliver")}
              className="h-12 rounded-full bg-sky px-6 font-semibold"
            >
              Mark as delivered
            </button>
          )}
        </div>
      )}

      {step.isError && (
        <p role="alert" className="mt-3 text-sm font-semibold text-[#9b1c1c]">
          {errorText(step.error)}
        </p>
      )}
    </section>
  );
}

function Items({
  order,
  money,
}: {
  order: AdminOrderDetail;
  money: (minor: number) => string;
}) {
  return (
    <section className={card}>
      <h2 className="font-semibold">Items</h2>
      <ul className="mt-3 divide-y divide-line">
        {order.items.map((item, i) => (
          <li key={i} className="flex items-center gap-4 py-3">
            <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#f4f8fc]">
              {item.imageUrl && (
                <img
                  src={item.imageUrl}
                  alt=""
                  className="size-full object-contain mix-blend-multiply"
                />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{item.productName}</p>
              <p className="truncate text-sm text-muted">
                {item.variantName} ·{" "}
                <span className="font-mono">{item.sku}</span>
              </p>
            </div>
            <p className="shrink-0 text-right font-mono text-sm">
              {item.quantity} × {money(item.unitPrice)}
              <br />
              <span className="font-medium">{money(item.lineTotal)}</span>
            </p>
          </li>
        ))}
      </ul>

      <dl className="mt-3 grid grid-cols-[1fr_auto] gap-y-1.5 border-t border-line pt-4 text-sm">
        <dt className="text-muted">Subtotal</dt>
        <dd className="font-mono">{money(order.subtotal)}</dd>
        <dt className="text-muted">Delivery ({order.deliveryZone})</dt>
        <dd className="font-mono">{money(order.deliveryFee)}</dd>
        {order.discount > 0 && (
          <>
            <dt className="text-muted">
              Discount{order.discountCode && ` (${order.discountCode})`}
            </dt>
            <dd className="font-mono">−{money(order.discount)}</dd>
          </>
        )}
        <dt className="font-semibold">Total</dt>
        <dd className="font-mono font-semibold">{money(order.total)}</dd>
        {order.currency !== "NGN" && (
          <>
            <dt className="text-muted">Charged in naira</dt>
            <dd className="font-mono text-muted">
              {formatMoney(order.totalKobo, "NGN")}
            </dd>
          </>
        )}
      </dl>
    </section>
  );
}

function Customer({ order }: { order: AdminOrderDetail }) {
  const a = order.deliveryAddress;
  return (
    <section className={card}>
      <h2 className="font-semibold">Customer</h2>
      <p className="mt-3 font-semibold">{order.customerName}</p>
      <p className="text-sm">
        <a href={`mailto:${order.email}`} className="hover:underline">
          {order.email}
        </a>
      </p>
      <p className="text-sm">
        <a href={`tel:${order.phone}`} className="hover:underline">
          {order.phone}
        </a>
      </p>

      <h3 className="mt-5 text-sm font-semibold">Deliver to</h3>
      <address className="mt-1 text-sm leading-relaxed not-italic text-muted">
        {a.fullName}
        <br />
        {a.line1}
        <br />
        {a.line2 && (
          <>
            {a.line2}
            <br />
          </>
        )}
        {a.city}, {a.state}
      </address>
    </section>
  );
}

function Payment({ order }: { order: AdminOrderDetail }) {
  return (
    <section className={card}>
      <h2 className="font-semibold">Payment</h2>
      <dl className="mt-3 grid gap-2 text-sm">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted">Status</dt>
          <dd>
            <StatusPill
              status={
                order.paymentStatus === "successful"
                  ? "paid"
                  : order.paymentStatus
              }
            />
          </dd>
        </div>
        {order.paidAt && (
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Paid</dt>
            <dd>{when(order.paidAt)}</dd>
          </div>
        )}
        {order.paymentReference && (
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Paystack ref</dt>
            <dd className="truncate font-mono select-all">
              {order.paymentReference}
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}

// What happened and when. Staff names come from the audit log.
function Timeline({
  order,
  history,
}: {
  order: AdminOrderDetail;
  history: OrderHistoryEntry[];
}) {
  const entry = (action: string) => history.find((h) => h.action === action);
  const cancelled = entry("order.cancelled");

  const events = [
    { label: "Order placed", at: order.createdAt },
    { label: "Paid", at: order.paidAt },
    {
      label: "Shipped",
      at: order.shippedAt,
      by: entry("order.shipped")?.staffName,
      note: order.courier
        ? `${order.courier} · ${order.trackingReference}`
        : null,
    },
    {
      label: "Delivered",
      at: order.deliveredAt,
      by: entry("order.delivered")?.staffName,
    },
    {
      label: "Cancelled",
      at: order.cancelledAt,
      by: order.cancelledByCustomer ? "the customer" : cancelled?.staffName,
      note: cancelled?.details?.reason,
    },
  ].filter((e) => e.at);

  return (
    <section className={card}>
      <h2 className="font-semibold">Timeline</h2>
      <ol className="mt-4 grid gap-5 border-l-2 border-line pl-5">
        {events.map((e) => (
          <li key={e.label} className="relative">
            <span className="absolute top-1.5 -left-[27px] size-3 rounded-full bg-navy ring-4 ring-white" />
            <p className="font-semibold">{e.label}</p>
            <p className="text-sm text-muted">
              {when(e.at!)}
              {e.by && ` · by ${e.by}`}
            </p>
            {e.note && <p className="mt-1 text-sm">{e.note}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}
