import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { pool } from '../../src/database/db';
import { redis } from '../../src/database/redis';
import { confirmPayment, placeOrder } from '../../src/services/checkout.service';
import { verifyTransaction } from '../../src/services/paystack.service';
import { ReviewError, createReview, findProductReviews, moderateReview, reviewEligibility } from '../../src/models/review.model';
import { LAGOS_FEE_KOBO, PRICE_KOBO, addStaff, checkoutInput, resetDatabase, seedStore } from './fixtures';

vi.mock('../../src/services/paystack.service', () => ({
  initializeTransaction: vi.fn(async ({ reference }: { reference: string }) => ({ authorization_url: `https://checkout.paystack.test/${reference}`, reference })),
  verifyTransaction: vi.fn(),
}));
vi.mock('../../src/services/email.service', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  sendOrderConfirmationEmail: vi.fn(async () => {}),
}));

let customerId: number;
let staffId: number;
let variantId: number;
let productId: number;

const REVIEW = { rating: 5, title: 'Brilliant', body: 'Works perfectly, arrived quickly.' };

async function addCustomer(email = 'ada@example.com') {
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO users (email, password_hash, first_name, last_name, email_verified_at)
     VALUES ($1, 'x', 'Ada', 'Buyer', now()) RETURNING id`,
    [email],
  );
  return rows[0].id;
}

// Buys one, pays for it, and (unless told not to) marks it delivered
async function buy({ forVariant = variantId, as = customerId as number | null, email = 'ada@example.com', delivered = true } = {}) {
  const { rows: [v] } = await pool.query<{ price: number }>(`SELECT price_kobo AS price FROM product_variants WHERE id = $1`, [forVariant]);
  const { reference } = await placeOrder(
    checkoutInput(forVariant, { email, items: [{ variantId: forVariant, quantity: 1 }], expectedTotal: v.price + LAGOS_FEE_KOBO }),
    as,
  );
  vi.mocked(verifyTransaction).mockResolvedValue({ status: 'success', amount: v.price + LAGOS_FEE_KOBO, currency: 'NGN', id: 1, gateway_response: 'Approved' } as never);
  await confirmPayment(reference);
  if (delivered) await pool.query(`UPDATE orders SET fulfilment_status = 'delivered' WHERE reference = $1`, [reference]);
}

async function refusal(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (err) {
    if (err instanceof ReviewError) return err.code;
    throw err;
  }
  throw new Error('Expected the review to be refused, but it was accepted');
}

// A game sold on two platforms: two products that share one RAWG id
async function addGameOnTwoPlatforms() {
  const { rows: [cat] } = await pool.query<{ id: number }>(`SELECT id FROM categories LIMIT 1`);
  const ids: { productId: number; variantId: number }[] = [];
  for (const platform of ['ps5', 'xbox']) {
    const { rows: [p] } = await pool.query<{ id: number }>(
      `INSERT INTO products (category_id, name, slug, status, source, external_id)
       VALUES ($1, $2, $2, 'published', 'rawg', $3) RETURNING id`,
      [cat.id, `test-game-${platform}`, `777:${platform}`],
    );
    const { rows: [v] } = await pool.query<{ id: number }>(
      `INSERT INTO product_variants (product_id, sku, name, price_kobo, is_default) VALUES ($1, $2, 'Standard', $3, true) RETURNING id`,
      [p.id, `GAME-${platform}`, PRICE_KOBO],
    );
    await pool.query(`INSERT INTO inventory (variant_id, quantity_on_hand) VALUES ($1, 5)`, [v.id]);
    ids.push({ productId: p.id, variantId: v.id });
  }
  return ids;
}

beforeEach(async () => {
  vi.clearAllMocks();
  await resetDatabase();
  ({ variantId } = await seedStore({ stock: 10 }));
  ({ rows: [{ id: productId }] } = await pool.query(`SELECT product_id AS id FROM product_variants WHERE id = $1`, [variantId]));
  customerId = await addCustomer();
  staffId = await addStaff();
});

afterAll(async () => {
  redis.disconnect();
  await pool.end();
});

describe('who can review', () => {
  it("turns away someone who hasn't bought the product", async () => {
    expect(await refusal(createReview(customerId, { productId, ...REVIEW }))).toBe('NOT_DELIVERED');
  });

  it("turns away a buyer whose order hasn't been delivered yet", async () => {
    await buy({ delivered: false });
    expect(await refusal(createReview(customerId, { productId, ...REVIEW }))).toBe('NOT_DELIVERED');
  });

  it('accepts a buyer once the order is delivered, and holds the review for staff', async () => {
    await buy();

    await createReview(customerId, { productId, ...REVIEW });

    const { rows } = await pool.query(`SELECT status FROM reviews WHERE user_id = $1`, [customerId]);
    expect(rows).toEqual([{ status: 'pending' }]);
  });

  it('counts an order placed as a guest with the same verified email', async () => {
    await buy({ as: null });
    expect((await reviewEligibility(customerId, productId)).canReview).toBe(true);
  });

  it('allows one review per customer per product', async () => {
    await buy();
    await createReview(customerId, { productId, ...REVIEW });

    expect(await refusal(createReview(customerId, { productId, ...REVIEW }))).toBe('ALREADY_REVIEWED');
    expect((await reviewEligibility(customerId, productId)).reason).toBe('ALREADY_REVIEWED');
  });

  it('lets a rejected review be rewritten, which sends it back for approval', async () => {
    await buy();
    await createReview(customerId, { productId, ...REVIEW });
    const { rows: [r] } = await pool.query<{ id: number }>(`SELECT id FROM reviews`);
    await moderateReview(r.id, 'rejected', staffId);

    await createReview(customerId, { productId, rating: 4, title: null, body: 'Rewritten without the rude bits.' });

    const { rows } = await pool.query(`SELECT status, rating FROM reviews`);
    expect(rows).toEqual([{ status: 'pending', rating: 4 }]);
  });
});

describe('what the product page shows', () => {
  it('counts only approved reviews in the average', async () => {
    const bayo = await addCustomer('bayo@example.com');
    await buy();
    await buy({ as: bayo, email: 'bayo@example.com' });
    await createReview(customerId, { productId, ...REVIEW, rating: 5 });
    await createReview(bayo, { productId, ...REVIEW, rating: 1 });
    const { rows: [first] } = await pool.query<{ id: number }>(`SELECT id FROM reviews WHERE user_id = $1`, [customerId]);

    await moderateReview(first.id, 'approved', staffId); // Bayo's stays pending

    const result = (await findProductReviews(productId, 1))!;
    expect(result.summary).toEqual({ average: 5, count: 1, stars: [1, 0, 0, 0, 0] });
    expect(result.reviews).toHaveLength(1);
    expect(result.reviews[0].author).toBe('Ada B.'); // first name and initial only
  });

  it('shares reviews between the platform versions of a game', async () => {
    const [ps5, xbox] = await addGameOnTwoPlatforms();
    await buy({ forVariant: ps5.variantId });
    await createReview(customerId, { productId: ps5.productId, ...REVIEW });
    const { rows: [r] } = await pool.query<{ id: number }>(`SELECT id FROM reviews`);
    await moderateReview(r.id, 'approved', staffId);

    expect((await findProductReviews(xbox.productId, 1))!.summary.count).toBe(1);
    // and the same person can't review the same game again through the other platform
    expect((await reviewEligibility(customerId, xbox.productId)).reason).toBe('ALREADY_REVIEWED');
  });

  it('records who approved or rejected a review', async () => {
    await buy();
    await createReview(customerId, { productId, ...REVIEW });
    const { rows: [r] } = await pool.query<{ id: number }>(`SELECT id FROM reviews`);

    await moderateReview(r.id, 'approved', staffId);

    const { rows } = await pool.query(`SELECT action FROM admin_actions WHERE user_id = $1`, [staffId]);
    expect(rows).toEqual([{ action: 'review.approved' }]);
  });
});
