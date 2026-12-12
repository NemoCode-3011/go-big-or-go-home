import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { pool } from '../../src/database/db';
import { redis } from '../../src/database/redis';
import { confirmPayment, placeOrder } from '../../src/services/checkout.service';
import { PaystackError, createRefund, verifyTransaction } from '../../src/services/paystack.service';
import { RefundError, requestRefund } from '../../src/services/refund.service';
import { LAGOS_FEE_KOBO, PRICE_KOBO, addStaff, checkoutInput, count, orderStatus, resetDatabase, seedStore } from './fixtures';

// Stand-ins for Paystack. PaystackError stays real, because the refund code checks for it.
vi.mock('../../src/services/paystack.service', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  initializeTransaction: vi.fn(async ({ reference }: { reference: string }) => ({ authorization_url: `https://checkout.paystack.test/${reference}`, reference })),
  verifyTransaction: vi.fn(),
  createRefund: vi.fn(),
  fetchRefund: vi.fn(),
  findRefundByReference: vi.fn(),
}));
vi.mock('../../src/services/email.service', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  sendOrderConfirmationEmail: vi.fn(async () => {}),
}));

const TOTAL = PRICE_KOBO + LAGOS_FEE_KOBO;
let staffId: number;

// An order that has been paid in full, the way a real one gets there
async function paidOrder() {
  const { variantId } = await seedStore({ stock: 5 });
  const { reference } = await placeOrder(checkoutInput(variantId), null);
  vi.mocked(verifyTransaction).mockResolvedValue({ status: 'success', amount: TOTAL, currency: 'NGN', id: 1, gateway_response: 'Approved' } as never);
  await confirmPayment(reference);
  return reference;
}

function refund(orderReference: string, amount: number) {
  return requestRefund({ orderReference, amount, reason: 'Test refund', actorId: staffId });
}

async function failureCode(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (err) {
    if (err instanceof RefundError) return err.code;
    throw err;
  }
  throw new Error('Expected the refund to fail, but it succeeded');
}

beforeEach(async () => {
  vi.clearAllMocks();
  await resetDatabase();
  staffId = await addStaff();
  // By default Paystack accepts the refund and starts working on it
  vi.mocked(createRefund).mockResolvedValue({ id: 555, status: 'pending' } as never);
});

afterAll(async () => {
  redis.disconnect();
  await pool.end();
});

describe('refunds', () => {
  it("won't refund an order that was never paid", async () => {
    const { variantId } = await seedStore({ stock: 5 });
    const { reference } = await placeOrder(checkoutInput(variantId), null);

    expect(await failureCode(refund(reference, 1_00))).toBe('NOT_PAID');
    expect(createRefund).not.toHaveBeenCalled();
  });

  it("won't refund more than was paid", async () => {
    const reference = await paidOrder();

    expect(await failureCode(refund(reference, TOTAL + 1))).toBe('TOO_MUCH');
    expect(await count('refunds')).toBe(0);
  });

  it('adds up partial refunds and stops at the amount paid', async () => {
    const reference = await paidOrder();

    await refund(reference, 60_000_00);
    await refund(reference, TOTAL - 60_000_00);

    expect(await failureCode(refund(reference, 1))).toBe('FULLY_REFUNDED');
    expect(createRefund).toHaveBeenCalledTimes(2);
  });

  it("can't be pushed past the amount paid by two refunds at once", async () => {
    const reference = await paidOrder();
    const sixtyPercent = Math.floor(TOTAL * 0.6);

    const attempts = await Promise.allSettled([refund(reference, sixtyPercent), refund(reference, sixtyPercent)]);

    expect(attempts.filter((a) => a.status === 'fulfilled')).toHaveLength(1);
    const lost = attempts.find((a): a is PromiseRejectedResult => a.status === 'rejected')!;
    expect((lost.reason as RefundError).code).toBe('TOO_MUCH');
    expect(createRefund).toHaveBeenCalledTimes(1);
  });

  it('stops counting a refund Paystack turned down, so it can be tried again', async () => {
    const reference = await paidOrder();
    vi.mocked(createRefund).mockRejectedValueOnce(new PaystackError('Refund amount is invalid'));

    expect(await failureCode(refund(reference, TOTAL))).toBe('PAYSTACK_REFUSED');
    expect(await count(`refunds WHERE status = 'failed'`)).toBe(1);

    await refund(reference, TOTAL); // nothing moved the first time, so the full amount is still available
    expect(await count(`refunds WHERE status <> 'failed'`)).toBe(1);
  });

  it("keeps counting a refund Paystack didn't answer, so it can't be sent twice", async () => {
    const reference = await paidOrder();
    vi.mocked(createRefund).mockRejectedValueOnce(new Error('network timeout'));

    expect(await failureCode(refund(reference, TOTAL))).toBe('NO_ANSWER');
    expect(await count(`refunds WHERE status = 'pending'`)).toBe(1);

    // The money may still be moving, so a second full refund must be refused
    expect(await failureCode(refund(reference, TOTAL))).toBe('FULLY_REFUNDED');
  });

  it('marks the order refunded once the processed refunds reach the amount paid', async () => {
    const reference = await paidOrder();
    vi.mocked(createRefund).mockResolvedValueOnce({ id: 556, status: 'processed' } as never);

    await refund(reference, TOTAL);

    expect((await orderStatus(reference)).payment).toBe('refunded');
  });

  it('records every refund request in the audit log', async () => {
    const reference = await paidOrder();

    await refund(reference, 10_000_00);

    expect(await count(`admin_actions WHERE action = 'order.refund_requested' AND user_id = $1`, [staffId])).toBe(1);
  });
});
