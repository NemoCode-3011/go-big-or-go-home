import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { pool } from '../../src/database/db';
import { redis } from '../../src/database/redis';
import { findWishlistProducts, getWishlistIds, mergeWishlist, replaceWishlist } from '../../src/models/wishlist.model';
import { resetDatabase, seedStore } from './fixtures';

let userId: number;
let categoryId: number;

// A product with one ₦10,000 variant, published unless told otherwise
async function addProduct(slug: string, status = 'published') {
  const { rows: [p] } = await pool.query<{ id: number }>(
    `INSERT INTO products (category_id, name, slug, status) VALUES ($1, $2, $2, $3) RETURNING id`,
    [categoryId, slug, status],
  );
  const { rows: [v] } = await pool.query<{ id: number }>(
    `INSERT INTO product_variants (product_id, sku, name, price_kobo, is_default) VALUES ($1, $2, 'Standard', 1000000, true) RETURNING id`,
    [p.id, `SKU-${slug}`],
  );
  await pool.query(`INSERT INTO inventory (variant_id, quantity_on_hand) VALUES ($1, 5)`, [v.id]);
  return p.id;
}

beforeEach(async () => {
  await resetDatabase();
  await seedStore({ stock: 5 }); // gives us a category to put products in
  ({ rows: [{ id: categoryId }] } = await pool.query(`SELECT id FROM categories LIMIT 1`));
  ({ rows: [{ id: userId }] } = await pool.query(
    `INSERT INTO users (email, password_hash, first_name, last_name) VALUES ('ada@example.com', 'x', 'Ada', 'Buyer') RETURNING id`,
  ));
});

afterAll(async () => {
  redis.disconnect();
  await pool.end();
});

describe('wishlist', () => {
  it('keeps the order the hearts were tapped, newest first', async () => {
    const [a, b, c] = [await addProduct('a'), await addProduct('b'), await addProduct('c')];

    await replaceWishlist(userId, [c, a, b]);

    expect(await getWishlistIds(userId)).toEqual([c, a, b]);
  });

  it('saves each product once, and skips ids that are not products', async () => {
    const a = await addProduct('a');

    await replaceWishlist(userId, [a, a, 999_999]);

    expect(await getWishlistIds(userId)).toEqual([a]);
  });

  it('removes what the browser no longer has', async () => {
    const [a, b] = [await addProduct('a'), await addProduct('b')];
    await replaceWishlist(userId, [b, a]);

    await replaceWishlist(userId, [a]);

    expect(await getWishlistIds(userId)).toEqual([a]);
  });

  it("adds a guest's list on sign-in without losing or doubling anything", async () => {
    const [a, b, c] = [await addProduct('a'), await addProduct('b'), await addProduct('c')];
    await replaceWishlist(userId, [a, b]);

    await mergeWishlist(userId, [c, a]); // the guest also hearted `a`

    const ids = await getWishlistIds(userId);
    expect(ids).toHaveLength(3);
    expect(new Set(ids)).toEqual(new Set([a, b, c]));
  });

  it('shows cards only for products still on sale, in the order asked', async () => {
    const [a, b] = [await addProduct('a'), await addProduct('b')];
    const gone = await addProduct('gone', 'archived');

    const cards = await findWishlistProducts([b, gone, a]);

    expect(cards.map((c) => c.id)).toEqual([b, a]);
  });
});
