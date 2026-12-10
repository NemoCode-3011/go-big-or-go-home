import { randomBytes } from "node:crypto";
import { withTransaction } from "../database/db";
import { logAdminAction } from "../models/audit.model";
import {
  insertRefund,
  lockPaidPayment,
  refundedSoFar,
  setRefundStatus,
  toRefundStatus,
  findRefundForSync,
  saveProviderRefundId,
} from "../models/refund.model";
import {
  PaystackError,
  createRefund,
  fetchRefund,
  findRefundByReference,
} from "./paystack.service";
import { formatMoney } from "../utils/money";

export class RefundError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function requestRefund(input: {
  orderReference: string;
  amount: number;
  reason: string;
  actorId: number;
  returnId?: number;
}) {
  // 1. Write the record first, inside a lock, so the total can never exceed what was paid
  const created = await withTransaction(async (db) => {
    const payment = await lockPaidPayment(db, input.orderReference);
    if (!payment)
      throw new RefundError(
        404,
        "NOT_PAID",
        "This order has no successful payment to refund.",
      );

    const remaining =
      payment.amount - (await refundedSoFar(db, payment.paymentId));
    if (remaining <= 0)
      throw new RefundError(
        400,
        "FULLY_REFUNDED",
        "This order has already been refunded in full.",
      );
    if (input.amount > remaining) {
      throw new RefundError(
        400,
        "TOO_MUCH",
        `You can refund at most ${formatMoney(remaining, payment.currency)} on this order.`,
      );
    }

    const reference = `GBGH-RF-${randomBytes(5).toString("hex").toUpperCase()}`;
    await insertRefund(db, {
      ...payment,
      returnId: input.returnId,
      reference,
      amount: input.amount,
      reason: input.reason,
      requestedBy: input.actorId,
    });
    await logAdminAction(
      {
        userId: input.actorId,
        action: "order.refund_requested",
        entityType: "order",
        entityId: payment.orderId,
        details: {
          reference,
          amount: input.amount,
          currency: payment.currency,
          reason: input.reason,
        },
      },
      db,
    );
    return { reference, payment };
  });

  // 2. Then ask Paystack
  try {
    const result = await createRefund({
      transaction: created.payment.paymentReference,
      amount: input.amount,
      currency: created.payment.currency,
      reference: created.reference,
      customerNote: `Refund for order ${input.orderReference}`,
      merchantNote: input.reason,
    });
    await saveProviderRefundId(created.reference, result.id);
    await setRefundStatus(
      created.reference,
      toRefundStatus(result.status),
      null,
    );
  } catch (err) {
    if (err instanceof PaystackError) {
      // A clear "no" from Paystack: nothing moved, so it no longer counts against the total
      await setRefundStatus(created.reference, "failed", err.message);
      throw new RefundError(
        502,
        "PAYSTACK_REFUSED",
        `Paystack refused the refund: ${err.message}`,
      );
    }
    // No answer (timeout or network): the money might still move, so it stays pending and keeps counting
    await setRefundStatus(
      created.reference,
      "pending",
      "No answer from Paystack. Use Check status before trying again.",
    );
    throw new RefundError(
      504,
      "NO_ANSWER",
      "Paystack didn't answer in time. The refund may still go through. Use Check status before trying again.",
    );
  }
  return created.reference;
}

// Asks Paystack where a refund is now. Used by the Check status button and by webhooks.
export async function syncRefund(reference: string) {
  const ours = await findRefundForSync(reference);
  if (!ours) throw new RefundError(404, "NOT_FOUND", "Refund not found.");

  let result;
  if (ours.providerRefundId) {
    result = await fetchRefund(ours.providerRefundId);
  } else {
    // Older refunds (or ones where Paystack never answered): look it up by our reference
    result = await findRefundByReference(reference);
    if (!result) {
      // Paystack has no refund with our reference. After a few minutes that means nothing was sent,
      // so it's marked failed and no longer counts against what can be refunded.
      const minutesOld =
        (Date.now() - new Date(ours.createdAt).getTime()) / 60_000;
      if (minutesOld > 10) {
        await setRefundStatus(
          reference,
          "failed",
          "Paystack has no record of this refund, so no money was sent. It’s safe to try again.",
        );
        return "failed" as const;
      }
      throw new RefundError(
        404,
        "NOT_YET",
        "Paystack hasn’t got this refund yet. Check again in a few minutes.",
      );
    }
    await saveProviderRefundId(reference, result.id);
  }
  console.info(`Refund ${reference}: Paystack says "${result.status}"`); // the raw answer, for checking against the dashboard
  const status = toRefundStatus(result.status);
  await setRefundStatus(reference, status, null);
  return status;
}
