import { pool } from "../database/db";

export type CartVariant = {
  variantId: number;
  productId: number;
  sku: string;
  variantName: string;
  variantCount: number;
  productName: string;
  productSlug: string;
  priceKobo: number;
  compareAtPriceKobo: number | null;
  imageUrl: string | null;
  stock: number; // on hand minus stock held for other people's checkouts
  purchasable: boolean;
};

export async function findCartVariants(variantIds: number[]): Promise<CartVariant[]> {
  const { rows } = await pool.query<CartVariant>(
    `
    SELECT
      v.id AS "variantId",
      p.id AS "productId",
      v.sku,
      v.name AS "variantName",
      (SELECT COUNT(*)::int FROM product_variants WHERE product_id = p.id AND is_active) AS "variantCount",
      p.name AS "productName",
      p.slug AS "productSlug",
      v.price_kobo AS "priceKobo",
      v.compare_at_price_kobo AS "compareAtPriceKobo",
      img.image_url AS "imageUrl",
      GREATEST(
        COALESCE(i.quantity_on_hand, 0) - COALESCE((
          SELECT SUM(r.quantity) FROM stock_reservations r
          WHERE r.variant_id = v.id AND r.status = 'active' AND r.expires_at > now()
        ), 0),
        0
      )::int AS stock,
      (v.is_active AND p.status = 'published') AS purchasable
    FROM product_variants v
    JOIN products p ON p.id = v.product_id
    LEFT JOIN inventory i ON i.variant_id = v.id
    LEFT JOIN LATERAL (
      SELECT image_url FROM product_images
      WHERE product_id = p.id AND (variant_id IS NULL OR variant_id = v.id)
      ORDER BY (variant_id IS NOT NULL) DESC, is_primary DESC, display_order
      LIMIT 1
    ) img ON true
    WHERE v.id = ANY($1)
    `,
    [variantIds],
  );
  return rows;
}

import { withTransaction } from "../database/db";
import type { PoolClient } from "pg";
import type { CartSyncInput } from "../validators/cart.validator";

export type SavedCartItem = {
  variantId: number;
  quantity: number;
  priceKoboAtAdd: number;
};

export async function getSavedCart(userId: number): Promise<SavedCartItem[]> {
  const { rows } = await pool.query<SavedCartItem>(
    `
    SELECT variant_id AS "variantId", quantity, price_kobo_at_add AS "priceKoboAtAdd"
    FROM cart_items WHERE user_id = $1 ORDER BY updated_at
    `,
    [userId],
  );
  return rows;
}

// INSERT … SELECT … FROM product_variants: only inserts when the variant still exists,
// so one deleted product can't make the whole save fail.
async function upsertItem(
  client: PoolClient,
  userId: number,
  item: CartSyncInput["items"][number],
  mode: "replace" | "add",
) {
  const onConflict =
    mode === "add"
      ? "quantity = LEAST(cart_items.quantity + EXCLUDED.quantity, 10)"
      : "quantity = EXCLUDED.quantity, price_kobo_at_add = EXCLUDED.price_kobo_at_add";
  await client.query(
    `
    INSERT INTO cart_items (user_id, variant_id, quantity, price_kobo_at_add)
    SELECT $1, v.id, $3, $4 FROM product_variants v WHERE v.id = $2
    ON CONFLICT (user_id, variant_id) DO UPDATE SET ${onConflict}, updated_at = now()
    `,
    [userId, item.variantId, item.quantity, item.priceKoboAtAdd],
  );
}

// The saved bag becomes exactly these items
export async function replaceSavedCart(
  userId: number,
  items: CartSyncInput["items"],
) {
  await withTransaction(async (client) => {
    await client.query(`DELETE FROM cart_items WHERE user_id = $1`, [userId]);
    for (const item of items) await upsertItem(client, userId, item, "replace");
  });
}

// Adds a guest bag into the saved bag (quantities add up, max 10)
export async function mergeIntoSavedCart(
  userId: number,
  items: CartSyncInput["items"],
) {
  await withTransaction(async (client) => {
    for (const item of items) await upsertItem(client, userId, item, "add");
  });
}
