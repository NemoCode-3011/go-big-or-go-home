import { useState, type FormEvent } from "react";
import { StatusPill } from "@/components/admin/StatusPill";
import { useCan } from "@/hooks/useAdmin";
import { useOrderRefunds, usePaymentActions } from "@/hooks/useAdminPayments";
import { ApiError } from "@/lib/api";
import { formatMoney } from "@/lib/money";

// What Paystack's answer means, in plain words
const CHECK_RESULT: Record<string, string> = {
  pending:
    "Paystack has it, but hasn't processed it yet. Test-mode refunds can take a while, so check again later.",
  processing: "Paystack is processing it now. Check again later.",
  processed: "Done: the money has gone back to the customer.",
  failed:
    "Paystack couldn’t complete it. Nothing was taken from your balance, so you can try again.",
  "needs-attention":
    "Paystack needs the customer’s bank details. Finish it in your Paystack dashboard under Refunds.",
};
const errorText = (err: unknown) =>
  err instanceof ApiError ? err.message : "Something went wrong. Try again.";
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-NG", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

// Paid, refunded so far, what's left, and the refund form for owners
export default function RefundPanel({
  orderReference,
}: {
  orderReference: string;
}) {
  const { data } = useOrderRefunds(orderReference);
  const { refund, check } = usePaymentActions();
  const can = useCan();
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [checked, setChecked] = useState<{
    reference: string;
    status: string;
    at: string;
  } | null>(null);

  if (!data) return null; // no successful payment, so nothing to refund
  const money = (minor: number) => formatMoney(minor, data.currency);
  const remaining = data.paid - data.refunded;
  const minor = Math.round(Number(amount) * 100);
  const valid =
    Number.isFinite(minor) &&
    minor > 0 &&
    minor <= remaining &&
    reason.trim().length >= 3;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!confirming) return setConfirming(true); // the first click asks; the second sends money
    refund.mutate(
      { orderReference, amount: minor, reason: reason.trim() },
      {
        onSuccess: () => {
          setAmount("");
          setReason("");
        },
        onSettled: () => setConfirming(false),
      },
    );
  };

  return (
    <section className="rounded-2xl bg-white p-5 shadow-card sm:p-6">
      <h2 className="font-semibold">Refunds</h2>
      <dl className="mt-3 grid grid-cols-[1fr_auto] gap-y-1 text-sm">
        <dt className="text-muted">Paid</dt>
        <dd className="font-mono">{money(data.paid)}</dd>
        <dt className="text-muted">Refunded or in progress</dt>
        <dd className="font-mono">{money(data.refunded)}</dd>
        <dt className="font-semibold">Left to refund</dt>
        <dd className="font-mono font-semibold">{money(remaining)}</dd>
      </dl>

      {can("payments.write") && remaining > 0 && (
        <form
          onSubmit={onSubmit}
          className="mt-4 grid gap-3 border-t border-line pt-4"
        >
          <div className="grid gap-1">
            <label className="text-sm font-semibold" htmlFor="rf-amount">
              Amount ({data.currency})
            </label>
            <div className="flex gap-2">
              <input
                id="rf-amount"
                required
                inputMode="decimal"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setConfirming(false);
                }}
                className="h-11 w-full rounded-xl border border-line px-3.5 font-mono text-base"
              />
              <button
                type="button"
                onClick={() => {
                  setAmount(String(remaining / 100));
                  setConfirming(false);
                }}
                className="h-11 shrink-0 rounded-xl border border-line px-3 text-sm font-semibold"
              >
                All
              </button>
            </div>
          </div>
          <div className="grid gap-1">
            <label className="text-sm font-semibold" htmlFor="rf-reason">
              Reason
            </label>
            <input
              id="rf-reason"
              required
              minLength={3}
              maxLength={300}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Item out of stock"
              className="h-11 rounded-xl border border-line px-3.5 text-base"
            />
          </div>
          <button
            type="submit"
            disabled={!valid || refund.isPending}
            className={`h-11 rounded-full px-5 font-semibold disabled:opacity-40 ${confirming ? "bg-[#9b1c1c] text-white" : "bg-sky"}`}
          >
            {refund.isPending
              ? "Sending to Paystack…"
              : confirming
                ? `Yes, refund ${money(minor)}`
                : "Refund"}
          </button>
          {confirming && (
            <p className="text-xs text-muted">
              This sends money back to the customer's card or account. It can't
              be undone.
            </p>
          )}
          {refund.isError && (
            <p role="alert" className="text-sm font-semibold text-[#9b1c1c]">
              {errorText(refund.error)}
            </p>
          )}
        </form>
      )}

      {data.refunds.length > 0 && (
        <ul className="mt-4 grid gap-2 border-t border-line pt-4">
          {data.refunds.map((r) => (
            <li
              key={r.reference}
              className="rounded-xl border border-line p-3 text-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-medium">{money(r.amount)}</span>
                <StatusPill status={r.status} />
              </div>
              <p className="mt-1 text-muted">
                {r.reason}
                {r.requestedBy && ` · ${r.requestedBy}`} · {when(r.createdAt)}
              </p>
              {r.lastError && (
                <p className="mt-1 text-[#9b1c1c]">{r.lastError}</p>
              )}
              {can("payments.write") &&
                ["pending", "processing", "needs-attention"].includes(
                  r.status,
                ) && (
                  <button
                    type="button"
                    disabled={check.isPending}
                    onClick={() =>
                      check.mutate(r.reference, {
                        onSuccess: (res) =>
                          setChecked({
                            reference: r.reference,
                            status: res.status,
                            at: new Date().toLocaleTimeString("en-NG", {
                              hour: "numeric",
                              minute: "2-digit",
                            }),
                          }),
                      })
                    }
                    className="mt-2 text-sm font-semibold underline"
                  >
                    {check.isPending ? "Checking…" : "Check status"}
                  </button>
                )}
              {checked?.reference === r.reference && (
                <p role="status" className="mt-2 text-sm">
                  <span className="text-muted">Checked at {checked.at}:</span>{" "}
                  {CHECK_RESULT[checked.status] ?? checked.status}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      {check.isError && (
        <p role="alert" className="mt-2 text-sm font-semibold text-[#9b1c1c]">
          {errorText(check.error)}
        </p>
      )}
    </section>
  );
}
