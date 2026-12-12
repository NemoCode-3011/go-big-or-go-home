import { pool, withTransaction } from '../database/db';
import type { PoolClient } from 'pg';
import { CARD_JOINS, PRODUCT_JOINS, SUMMARY_COLUMNS, toSummary } from './product.model';

// The saved product ids, newest first (the order the hearts were tapped)
export async function getWishlistIds(userId: number): Promise<number[]> {
  const { rows } = await pool.query<{ productId: number }>(
    `SELECT product_id AS "productId" FROM wishlist_items WHERE user_id = $1 ORDER BY created_at DESC, product_id`,
    [userId],
  );
  return rows.map((r) => r.productId);
}

// Saves ids that aren't there yet. Unknown product ids are skipped rather than failing the
// whole save. `productIds` is newest first, so the timestamps step back to keep that order.
async function addIds(db: PoolClient, userId: number, productIds: number[]) {
  await db.query(
    `INSERT INTO wishlist_items (user_id, product_id, created_at)
     SELECT $1, p.id, now() - (array_position($2::bigint[], p.id) * interval '1 millisecond')
     FROM products p
     WHERE p.id = ANY($2::bigint[])
     ON CONFLICT DO NOTHING`,
    [userId, productIds],
  );
}

// The whole list as the browser has it now (after a heart is tapped or untapped)
export async function replaceWishlist(userId: number, productIds: number[]) {
  await withTransaction(async (db) => {
    await db.query(`DELETE FROM wishlist_items WHERE user_id = $1 AND NOT (product_id = ANY($2::bigint[]))`, [
      userId,
      productIds,
    ]);
    await addIds(db, userId, productIds);
  });
}

// A guest's browser wishlist, added on sign-in. Nothing already saved is lost or duplicated.
export async function mergeWishlist(userId: number, productIds: number[]) {
  await withTransaction((db) => addIds(db, userId, productIds));
}

// Product cards for the wishlist page, in the order given. Products no longer on sale drop out.
export async function findWishlistProducts(productIds: number[]) {
  if (productIds.length === 0) return [];
  const { rows } = await pool.query(
    `SELECT ${SUMMARY_COLUMNS} ${PRODUCT_JOINS} ${CARD_JOINS}
     WHERE p.status = 'published' AND p.id = ANY($1::bigint[])
     ORDER BY array_position($1::bigint[], p.id)`,
    [productIds],
  );
  // A saved game is one platform's version, so its card shows just that platform
  return rows.map((row) => toSummary({ ...row, platforms: row.platform ? [row.platform] : [] }));
}
