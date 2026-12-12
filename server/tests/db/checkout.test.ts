import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { pool } from '../../src/database/db';
import { redis } from '../../src/database/redis';
import { CheckoutError, confirmPayment, placeOrder } from '../../src/services/checkout.service';
import { verifyTransaction } from '../../src/services/paystack.service';
import { sendOrderConfirmationEmail } from '../../src/services/email.service';
import {
  LAGOS_FEE_KOBO, PRICE_KOBO, addDiscount, checkoutInput, count, heldStock, orderStatus, resetDatabase, seedStore, stockOnHand,
} from './fixtures';

// Paystack and email are stand-ins: tests must never reach the real services
vi.mock('../../src/services/paystack.service', () => ({
  initializeTransaction: vi.fn(async ({ reference }: { reference: string }) => ({
    authorization_url: `https://checkout.paystack.test/${reference}`,
    reference,
  })),
  verifyTransaction: vi.fn(),
}));
vi.mock('../../src/services/email.service', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  sendOrderConfirmationEmail: vi.fn(async () => {}),
}));

const TOTAL = PRICE_KOBO + LAGOS_FEE_KOBO;

// What Paystack would say about a successful payment of `amount`
function paystackSays(amount: number, currency = 'NGN') {
  vi.mocked(verifyTransaction).mockResolvedValue({ status: 'success', amount, currency, id: 987654, gateway_response: 'Approved' } as never);
}

// The error code a failed checkout threw, so tests can check why it failed
async function failureCode(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (err) {
    if (err instanceof CheckoutError) return err.code;
    throw err;
  }
  throw new Error('Expected the checkout to fail, but it succeeded');
}

beforeEach(async () => {
  vi.clearAllMocks();
  await resetDatabase();
});

afterAll(async () => {
  redis.disconnect();
  await pool.end();
});

describe('placing an order', () => {
  it('re-prices on the server and refuses a total the browser made up', async () => {
    const { variantId } = await seedStore({ stock: 5 });

    const code = await failureCode(placeOrder(checkoutInput(variantId, { expectedTotal: 1_00 }), null));

    expect(code).toBe('PRICE_CHANGED');
    expect(await count('orders')).toBe(0);
  });

  it('creates the order, holds the stock and records a pending payment', async () => {
    const { variantId } = await seedStore({ stock: 5 });

    const result = await placeOrder(checkoutInput(variantId, { items: [{ variantId, quantity: 2 }], expectedTotal: 2 * PRICE_KOBO + LAGOS_FEE_KOBO }), null);

    expect(result.authorizationUrl).toContain(result.reference);
    expect(await orderStatus(result.reference)).toEqual({ payment: 'pending', fulfilment: 'pending' });
    expect(await heldStock(variantId)).toBe(2);
    expect(await stockOnHand(variantId)).toBe(5); // nothing is deducted until it's paid
    expect(await count(`payments WHERE reference = $1 AND status = 'pending' AND amount = $2`, [result.reference, 2 * PRICE_KOBO + LAGOS_FEE_KOBO])).toBe(1);
  });

  it('returns the same order when the same checkout is sent twice', async () => {
    const { variantId } = await seedStore({ stock: 5 });
    const input = checkoutInput(variantId);

    const first = await placeOrder(input, null);
    const second = await placeOrder(input, null);

    expect(second.reference).toBe(first.reference);
    expect(await count('orders')).toBe(1);
  });

  it('never sells more than it has, even with checkouts at the same moment', async () => {
    const { variantId } = await seedStore({ stock: 2 });

    // Five people try to buy the last two, all at once
    const attempts = await Promise.allSettled(
      Array.from({ length: 5 }, (_, i) => placeOrder(checkoutInput(variantId, { email: `buyer${i}@example.com` }), null)),
    );

    const won = attempts.filter((a) => a.status === 'fulfilled');
    const lost = attempts.filter((a): a is PromiseRejectedResult => a.status === 'rejected');
    expect(won).toHaveLength(2);
    expect(lost).toHaveLength(3);
    // Turned away either at the stock lock, or earlier if the held stock was already visible
    for (const attempt of lost) expect(['OUT_OF_STOCK', 'STOCK_CHANGED']).toContain((attempt.reason as CheckoutError).code);
    expect(await heldStock(variantId)).toBe(2);
  });
});

describe('confirming a payment', () => {
  it('marks it paid and takes the stock exactly once, however many times it is confirmed', async () => {
    const { variantId } = await seedStore({ stock: 5 });
    const { reference } = await placeOrder(checkoutInput(variantId), null);
    paystackSays(TOTAL);

    // The webhook, the customer's return page and the background job can all arrive together
    const results = await Promise.all([confirmPayment(reference), confirmPayment(reference), confirmPayment(reference)]);

    expect(results).toEqual(['successful', 'successful', 'successful']);
    expect(await orderStatus(reference)).toEqual({ payment: 'successful', fulfilment: 'processing' });
    expect(await stockOnHand(variantId)).toBe(4);
    expect(await heldStock(variantId)).toBe(0);
    expect(sendOrderConfirmationEmail).toHaveBeenCalledTimes(1);
  });

  it("doesn't accept a payment for the wrong amount", async () => {
    const { variantId } = await seedStore({ stock: 5 });
    const { reference } = await placeOrder(checkoutInput(variantId), null);
    paystackSays(TOTAL - 1);

    expect(await confirmPayment(reference)).toBe('pending');
    expect((await orderStatus(reference)).payment).toBe('pending');
    expect(await stockOnHand(variantId)).toBe(5);
    expect(await count(`payment_discrepancies WHERE type = 'amount_mismatch'`)).toBe(1);
  });

  it("doesn't accept a payment in the wrong currency", async () => {
    const { variantId } = await seedStore({ stock: 5 });
    const { reference } = await placeOrder(checkoutInput(variantId), null);
    paystackSays(TOTAL, 'USD');

    expect(await confirmPayment(reference)).toBe('pending');
    expect(await count(`payment_discrepancies WHERE type = 'currency_mismatch'`)).toBe(1);
  });
});

describe('discount codes', () => {
  it('applies the discount to the items, not the delivery', async () => {
    const { variantId } = await seedStore({ stock: 5 });
    await addDiscount('SAVE10', { percent: 10 });

    const expected = PRICE_KOBO - PRICE_KOBO / 10 + LAGOS_FEE_KOBO;
    const { reference } = await placeOrder(checkoutInput(variantId, { discountCode: 'SAVE10', expectedTotal: expected }), null);

    expect(await count(`orders WHERE reference = $1 AND total = $2`, [reference, expected])).toBe(1);
  });

  it("can't be used past its limit by two people at once", async () => {
    const { variantId } = await seedStore({ stock: 5 });
    await addDiscount('LASTONE', { percent: 10, usageLimit: 1 });
    const expected = PRICE_KOBO - PRICE_KOBO / 10 + LAGOS_FEE_KOBO;

    const attempts = await Promise.allSettled(
      ['ada@example.com', 'bayo@example.com'].map((email) =>
        placeOrder(checkoutInput(variantId, { email, discountCode: 'LASTONE', expectedTotal: expected }), null),
      ),
    );

    expect(attempts.filter((a) => a.status === 'fulfilled')).toHaveLength(1);
    const lost = attempts.find((a): a is PromiseRejectedResult => a.status === 'rejected')!;
    expect((lost.reason as CheckoutError).code).toBe('DISCOUNT_INVALID');
  });

  it('lets the same person retry: their earlier unpaid checkout is closed and its stock released', async () => {
    const { variantId } = await seedStore({ stock: 5 });
    await addDiscount('LASTONE', { percent: 10, usageLimit: 1 });
    const expected = PRICE_KOBO - PRICE_KOBO / 10 + LAGOS_FEE_KOBO;
    const input = { email: 'ada@example.com', discountCode: 'LASTONE', expectedTotal: expected };

    const first = await placeOrder(checkoutInput(variantId, input), null);
    const second = await placeOrder(checkoutInput(variantId, input), null);

    expect((await orderStatus(first.reference)).payment).toBe('abandoned');
    expect((await orderStatus(second.reference)).payment).toBe('pending');
    expect(await heldStock(variantId)).toBe(1); // only the new attempt holds stock
  });
});
