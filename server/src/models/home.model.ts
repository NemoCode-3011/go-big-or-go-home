import { pool } from '../database/db';
import { PRIMARY_IMAGE_JOIN, PRODUCT_JOINS, SUMMARY_COLUMNS, type ProductSummary } from './product.model';

// How each Trending tab matches products. Games store their platform as "PS5", "Xbox Series X|S",
// "Nintendo Switch 2" and so on; accessories list them under compatible platforms.
export const PLATFORMS = {
  playstation: ['PS%', 'PlayStation%'],
  xbox: ['Xbox%'],
  nintendo: ['Nintendo%'],
  pc: ['PC'],
} as const;

export type PlatformKey = keyof typeof PLATFORMS;

export type HomeCategory = { name: string; slug: string; imageUrl: string | null };

// One picture per category: a featured product's photo if the category has one, otherwise its newest product.
export async function findHomeCategories() {
  const { rows } = await pool.query<HomeCategory>(`
    SELECT c.name, c.slug, pick.image_url AS "imageUrl"
    FROM categories c
    LEFT JOIN LATERAL (
      SELECT pi.image_url
      FROM products p
      JOIN product_images pi ON pi.product_id = p.id AND pi.is_primary
      LEFT JOIN collection_products cp ON cp.product_id = p.id
        AND cp.collection_id = (SELECT id FROM collections WHERE slug = 'featured')
      WHERE p.category_id = c.id AND p.status = 'published'
      ORDER BY (cp.product_id IS NOT NULL) DESC, p.created_at DESC
      LIMIT 1
    ) pick ON true
    WHERE c.is_active
      -- Empty categories (like Collectibles right now) stay off the homepage
      AND EXISTS (SELECT 1 FROM products p WHERE p.category_id = c.id AND p.status = 'published')
    ORDER BY c.display_order
  `);
  return rows;
}

// Best sellers of the last 14 days, then the Featured collection, then the newest products.
// Because it's all one ORDER BY, the list is never empty and always fills up to the limit.
export async function findTrending(platform: PlatformKey | null, limit = 8) {
  const params: unknown[] = [limit];
  let platformFilter = '';
  if (platform) {
    params.push(PLATFORMS[platform]);
    platformFilter = `
      AND EXISTS (
        SELECT 1 FROM product_attribute_values pav
        JOIN attributes a ON a.id = pav.attribute_id
        WHERE pav.product_id = p.id
          AND a.slug IN ('platform', 'compatible_platforms')
          AND pav.text_value ILIKE ANY($2)
      )`;
  }

  const { rows } = await pool.query<ProductSummary>(
    `
    WITH sold AS (
      SELECT v.product_id, SUM(oi.quantity) AS qty
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      JOIN product_variants v ON v.id = oi.variant_id
      WHERE o.payment_status = 'paid'
        AND o.fulfilment_status <> 'cancelled'
        AND o.created_at > now() - interval '14 days'
      GROUP BY v.product_id
    ),
    featured AS (
      SELECT cp.product_id, cp.display_order
      FROM collection_products cp
      JOIN collections col ON col.id = cp.collection_id
      WHERE col.slug = 'featured'
    )
    SELECT ${SUMMARY_COLUMNS}
    ${PRODUCT_JOINS}
    ${PRIMARY_IMAGE_JOIN}
    LEFT JOIN sold ON sold.product_id = p.id
    LEFT JOIN featured f ON f.product_id = p.id
    WHERE p.status = 'published'
      AND stock.availability <> 'out_of_stock'
      ${platformFilter}
    ORDER BY sold.qty DESC NULLS LAST, f.display_order NULLS LAST, p.created_at DESC, p.id
    LIMIT $1
    `,
    params,
  );
  return rows;
}

// Biggest percentage off first. Only in-stock items, since a deal you can't buy is just annoying.
export async function findDeals(limit = 12) {
  const { rows } = await pool.query<ProductSummary>(
    `
    SELECT ${SUMMARY_COLUMNS}
    ${PRODUCT_JOINS}
    ${PRIMARY_IMAGE_JOIN}
    WHERE p.status = 'published'
      AND price.compare_at > price.min_price
      AND stock.availability <> 'out_of_stock'
    ORDER BY price.min_price::numeric / price.compare_at, p.id
    LIMIT $1
    `,
    [limit],
  );
  return rows;
}

// A collection's products in the order the collection sets.
export async function findCollectionProducts(slug: string, limit = 12) {
  const { rows } = await pool.query<ProductSummary>(
    `
    SELECT ${SUMMARY_COLUMNS}
    ${PRODUCT_JOINS}
    ${PRIMARY_IMAGE_JOIN}
    JOIN collection_products cp ON cp.product_id = p.id
    JOIN collections col ON col.id = cp.collection_id AND col.slug = $1 AND col.is_active
    WHERE p.status = 'published'
    ORDER BY cp.display_order
    LIMIT $2
    `,
    [slug, limit],
  );
  return rows;
}