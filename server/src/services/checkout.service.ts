import { env } from "../config/env";
import { withTransaction } from "../database/db";
import { findCartVariants } from "../models/cart.model";
import { findCurrency } from "../models/currency.model";
import {
  completePayment,
  failPayment,
  findOrderByIdempotencyKey,
  findPaymentByReference,
  getOrderSummary,
  insertOrder,
  insertOrderItem,
  insertPayment,
  insertReservation,
  lockAvailableStock,
  markConfirmationSent,
  setAuthorizationUrl,
} from "../models/order.model";
import { buildQuote } from "./cart.service";
import { sendOrderConfirmationEmail } from "./email.service";
import { initializeTransaction, verifyTransaction } from "./paystack.service";
import { newOrderReference } from "../utils/orderReference";
import type { CheckoutInput } from "../validators/checkout.validator";
import { recordDiscrepancy } from "../models/discrepancy.model";
import { claimDiscount } from "../models/discount.model";
import { signOrderToken } from "../utils/orderToken";

// An expected problem with a clear message for the shopper (as opposed to a crash)
export class CheckoutError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

const MINIMUM: Record<string, number> = { NGN: 50_00, USD: 2_00 }; // Paystack's minimums, in kobo/cents

export async function placeOrder(input: CheckoutInput, userId: number | null) {
  // 1. Idempotency: the same key returns the same order, never a second one
  const existing = await findOrderByIdempotencyKey(input.idempotencyKey);
  if (existing) return existingResult(existing);

  // 2. Can we charge in this currency?
  const currency = await findCurrency(input.currency);
  if (!currency?.canCharge)
    throw new CheckoutError(
      "CURRENCY_NOT_SUPPORTED",
      "Please choose USD or NGN to pay.",
    );

  // 3. Re-quote on the server. The browser's numbers are never trusted.
  const quote = await buildQuote(input.items, {
    currency: currency.code,
    state: input.address.state,
    discountCode: input.discountCode,
  });

  if (!quote.delivery || quote.deliveryFee === null) {
    throw new CheckoutError(
      "NO_DELIVERY",
      quote.deliveryError ?? "We can’t deliver to this address.",
    );
  }
  if (quote.lines.some((l) => l.status !== "ok")) {
    throw new CheckoutError(
      "STOCK_CHANGED",
      "Some items in your bag are no longer available in that quantity. Please review your bag.",
      409,
    );
  }
  if (input.discountCode && quote.discountError) {
    throw new CheckoutError("DISCOUNT_INVALID", quote.discountError);
  }
  if (quote.total !== input.expectedTotal) {
    throw new CheckoutError(
      "PRICE_CHANGED",
      "Your total changed since you last saw it. Please check the new total and try again.",
      409,
    );
  }
  if (quote.total < (MINIMUM[quote.currency] ?? 0)) {
    throw new CheckoutError(
      "BELOW_MINIMUM",
      "This order is below the minimum payment amount.",
    );
  }

  const variants = new Map(
    (await findCartVariants(quote.lines.map((l) => l.variantId))).map((v) => [
      v.variantId,
      v,
    ]),
  );
  const reference = newOrderReference();

  // 4. One transaction: lock stock, check it, create the order, reserve stock, record the payment
  try {
    await withTransaction(async (client) => {
      const available = await lockAvailableStock(
        client,
        quote.lines.map((l) => l.variantId),
      );
      for (const line of quote.lines) {
        if ((available.get(line.variantId) ?? 0) < line.quantity) {
          throw new CheckoutError(
            "OUT_OF_STOCK",
            `${line.productName} just sold out in that quantity. Please review your bag.`,
            409,
          );
        }
      }

      // Claim the discount code here, in the same transaction as the order, so its limits can't be
      // beaten by two checkouts at once. After the stock locks, matching completePayment's lock order.
      if (quote.appliedDiscount) {
        const problem = await claimDiscount(
          client,
          quote.appliedDiscount.code,
          input.email,
        );
        if (problem) throw new CheckoutError("DISCOUNT_INVALID", problem, 409);
      }

      const orderId = await insertOrder(client, {
        reference,
        idempotencyKey: input.idempotencyKey,
        userId,
        email: input.email,
        address: { ...input.address, line2: input.address.line2 ?? null },
        deliveryZone: quote.delivery!.zone,
        currency: quote.currency,
        ngnPerUnit: quote.ngnPerUnit,
        subtotal: quote.subtotal,
        deliveryFee: quote.deliveryFee!,
        discount: quote.discount,
        total: quote.total,
        subtotalKobo: quote.subtotalKobo,
        deliveryFeeKobo: quote.deliveryFeeKobo!,
        discountKobo: quote.discountKobo,
        totalKobo: quote.totalKobo,
        discountCode: quote.appliedDiscount?.code ?? null,
      });

      for (const line of quote.lines) {
        const v = variants.get(line.variantId)!;
        await insertOrderItem(client, orderId, {
          productId: v.productId,
          variantId: v.variantId,
          productName: v.productName,
          variantName: v.variantCount > 1 ? v.variantName : "",
          sku: v.sku,
          imageUrl: v.imageUrl,
          unitPrice: line.unitPrice,
          unitPriceKobo: line.priceKobo,
          quantity: line.quantity,
          lineTotal: line.lineTotal,
        });
        await insertReservation(client, orderId, line.variantId, line.quantity);
      }

      await insertPayment(
        client,
        orderId,
        reference,
        quote.total,
        quote.currency,
      );
    });
  } catch (err) {
    // Two identical requests at the same instant: the database's UNIQUE rule stopped the second one
    if ((err as { code?: string }).code === "23505") {
      const again = await findOrderByIdempotencyKey(input.idempotencyKey);
      if (again) return existingResult(again);
    }
    throw err;
  }

  // 5. Ask Paystack for a payment page. Outside the transaction, so a slow Paystack never holds locks.
  try {
    const accessToken = signOrderToken(reference);
    const tx = await initializeTransaction({
      email: input.email,
      amount: quote.total,
      currency: quote.currency,
      reference,
      callbackUrl: `${env.appUrl}/checkout/result?t=${encodeURIComponent(accessToken)}`,
      metadata: { orderReference: reference },
    });
    await setAuthorizationUrl(reference, tx.authorization_url);
    return { reference, authorizationUrl: tx.authorization_url, accessToken };
  } catch (err) {
    console.error("Paystack initialize failed:", err);
    await failPayment(reference, "failed", "Could not start payment");
    throw new CheckoutError(
      "PAYMENT_START_FAILED",
      "We couldn’t start the payment. Please try again in a moment.",
      502,
    );
  }
}

function existingResult(order: {
  reference: string;
  paymentStatus: string;
  authorizationUrl: string | null;
}) {
  if (order.paymentStatus === "pending" && order.authorizationUrl) {
    return {
      reference: order.reference,
      authorizationUrl: order.authorizationUrl,
      accessToken: signOrderToken(order.reference),
    };
  }
  throw new CheckoutError(
    "ORDER_CLOSED",
    "This checkout has already finished. Please refresh the page.",
    409,
  );
}

export type ResultStatus =
  | "successful"
  | "failed"
  | "abandoned"
  | "pending"
  | "not_found";

// Called when the shopper returns from Paystack. Safe to call any number of times.
export async function confirmPayment(reference: string): Promise<ResultStatus> {
  const payment = await findPaymentByReference(reference);
  if (!payment) return "not_found";
  if (payment.status !== "pending") return payment.status as ResultStatus; // already settled

  let tx;
  try {
    tx = await verifyTransaction(reference);
  } catch (err) {
    // A timeout or network error is UNKNOWN, not a failure. Never tell someone they failed when they may have paid.
    console.error("Paystack verify failed:", err);
    return "pending";
  }

  if (tx.status === "success") {
    // The amount and currency must match what we asked for
    if (tx.amount !== payment.amount || tx.currency !== payment.currency) {
      await withTransaction((client) =>
        recordDiscrepancy(client, {
          orderId: payment.orderId,
          paymentId: payment.id,
          type:
            tx.currency !== payment.currency
              ? "currency_mismatch"
              : "amount_mismatch",
          details: {
            expected: { amount: payment.amount, currency: payment.currency },
            received: { amount: tx.amount, currency: tx.currency },
          },
        }),
      );
      return "pending";
    }

    const didComplete = await completePayment(
      payment.id,
      String(tx.id),
      tx.gateway_response,
    );
    if (didComplete) {
      const order = await getOrderSummary(reference);
      if (order) {
        sendOrderConfirmationEmail(order)
          .then(() => markConfirmationSent(order.id))
          .catch((err) => console.error("Confirmation email failed:", err)); // 6C retries these
      }
    }
    return "successful";
  }

  if (tx.status === "failed" || tx.status === "reversed") {
    await failPayment(reference, "failed", tx.gateway_response);
    return "failed";
  }
  if (tx.status === "abandoned") {
    await failPayment(reference, "abandoned", tx.gateway_response);
    return "abandoned";
  }
  return "pending"; // ongoing, processing, queued…
}

// Called by the webhook when Paystack says a charge succeeded
export async function handleSuccessfulCharge(reference: string) {
  const payment = await findPaymentByReference(reference);
  if (!payment) return; // not one of ours

  if (payment.status === "pending") {
    await confirmPayment(reference); // verifies with Paystack, then marks paid exactly once
    return;
  }

  // We'd marked it failed or abandoned, but money arrived anyway (e.g. they finished paying late)
  if (payment.status === "failed" || payment.status === "abandoned") {
    const tx = await verifyTransaction(reference);
    if (tx.status === "success") {
      await withTransaction((client) =>
        recordDiscrepancy(client, {
          orderId: payment.orderId,
          paymentId: payment.id,
          type: "paid_after_failure",
          details: {
            previousStatus: payment.status,
            amount: tx.amount,
            currency: tx.currency,
          },
        }),
      );
    }
  }
}
