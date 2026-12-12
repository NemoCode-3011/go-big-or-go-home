import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { pool, withTransaction } from '../../src/database/db';
import { redis } from '../../src/database/redis';
import { placeOrder } from '../../src/services/checkout.service';
import { ReturnError, createReturn } from '../../src/models/return.model';
import { LAGOS_FEE_KOBO, PRICE_KOBO, checkoutInput, count, resetDatabase, seedStore } from './fixtures';

vi.mock('../../src/services/paystack.service', () => ({
  initializeTransaction: vi.fn(async ({ reference }: { reference: string }) => ({ authorization_url: `https://checkout.paystack.test/${reference}`, reference })),
  verifyTransaction: vi.fn(),
}));

// An order for two of the same item; returns only look at what was bought, not at payment
async function orderOfTwo() {
  const { variantId } = await seedStore({ stock: 5 });
  const { reference } = await placeOrder(
    checkoutInput(variantId, { items: [{ variantId, quantity: 2 }], expectedTotal: 2 * PRICE_KOBO + LAGOS_FEE_KOBO }),
    null,
  );
  const { rows } = await pool.query<{ orderId: number; itemId: number }>(
    `SELECT o.id AS "orderId", i.id AS "itemId" FROM orders o JOIN order_items i ON i.order_id = o.id WHERE o.reference = $1`,
    [reference],
  );
  return rows[0];
}

function askToReturn(orderId: number, orderItemId: number, quantity: number) {
  return withTransaction((db) =>
    createReturn(db, { orderId, reason: 'faulty', details: 'It stopped working.', images: [], items: [{ orderItemId, quantity }] }),
  );
}

async function failureCode(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (err) {
    if (err instanceof ReturnError) return err.code;
    throw err;
  }
  throw new Error('Expected the return to be refused, but it was accepted');
}

async function setReturnStatus(orderId: number, status: string) {
  await pool.query(`UPDATE returns SET status = $2 WHERE order_id = $1`, [orderId, status]);
}

beforeEach(async () => {
  vi.clearAllMocks();
  await resetDatabase();
});

afterAll(async () => {
  redis.disconnect();
  await pool.end();
});

describe('returns', () => {
  it("won't take back more than was bought", async () => {
    const { orderId, itemId } = await orderOfTwo();
    expect(await failureCode(askToReturn(orderId, itemId, 3))).toBe('TOO_MANY');
  });

  it("won't take back an item from a different order", async () => {
    const { orderId } = await orderOfTwo();
    expect(await failureCode(askToReturn(orderId, 999_999, 1))).toBe('BAD_ITEM');
  });

  it('allows only one open return per order', async () => {
    const { orderId, itemId } = await orderOfTwo();
    await askToReturn(orderId, itemId, 1);

    expect(await failureCode(askToReturn(orderId, itemId, 1))).toBe('ALREADY_OPEN');
  });

  it('frees the items again when a return is rejected', async () => {
    const { orderId, itemId } = await orderOfTwo();
    await askToReturn(orderId, itemId, 2);
    await setReturnStatus(orderId, 'rejected');

    await askToReturn(orderId, itemId, 2);
    expect(await count(`returns WHERE order_id = $1 AND status = 'requested'`, [orderId])).toBe(1);
  });

  it('allows returns in parts, but never more than was bought in total', async () => {
    const { orderId, itemId } = await orderOfTwo();
    await askToReturn(orderId, itemId, 1);
    await setReturnStatus(orderId, 'refunded'); // the first one is finished

    expect(await failureCode(askToReturn(orderId, itemId, 2))).toBe('TOO_MANY'); // only one is left
    await askToReturn(orderId, itemId, 1);
    expect(await count(`returns WHERE order_id = $1`, [orderId])).toBe(2);
  });

  it("can't have the same items claimed by two requests at once", async () => {
    const { orderId, itemId } = await orderOfTwo();

    const attempts = await Promise.allSettled([askToReturn(orderId, itemId, 2), askToReturn(orderId, itemId, 2)]);

    expect(attempts.filter((a) => a.status === 'fulfilled')).toHaveLength(1);
    const lost = attempts.find((a): a is PromiseRejectedResult => a.status === 'rejected')!;
    expect(['TOO_MANY', 'ALREADY_OPEN']).toContain((lost.reason as ReturnError).code);
  });
});
