import { pool } from '../database/db';

export type CartVariant = {
  variantId: number;
  variantName: string;
  variantCount: number;
  productName: string;
  productSlug: string;
  priceKobo: number;
  compareAtPriceKobo: number | null;
  imageUrl: string | null;
  stock: number;
  purchasable: boolean;
};

// Current data for the variants in a cart, in one query
export async function findCartVariants(variantIds: number[]): Promise<CartVariant[]> {
  const { rows } = await pool.query<CartVariant>(
    `
    SELECT
      v.id AS "variantId",
      v.name AS "variantName",
      (SELECT COUNT(*)::int FROM product_variants WHERE product_id = p.id AND is_active) AS "variantCount",
      p.name AS "productName",
      p.slug AS "productSlug",
      v.price_kobo AS "priceKobo",
      v.compare_at_price_kobo AS "compareAtPriceKobo",
      img.image_url AS "imageUrl",
      COALESCE(i.quantity_on_hand, 0) AS stock,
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