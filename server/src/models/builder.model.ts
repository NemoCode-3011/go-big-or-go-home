import { pool } from '../database/db';
import type { Attrs } from '../services/builder.rules';

export type Candidate = {
  variantId: number;
  productId: number;
  slug: string;
  name: string;
  subcategory: string;
  priceKobo: number;
  availability: 'in_stock' | 'low_stock' | 'out_of_stock';
  imageUrl: string | null;
  attrs: Attrs;
};

// Every on-sale variant in these subcategories, with the specs the rules look at.
// A product with several variants (a chair in two colours) appears once per variant.
export async function findCandidates(subcategories: string[]): Promise<Candidate[]> {
  const { rows } = await pool.query<Candidate>(
    `SELECT v.id AS "variantId", p.id AS "productId", p.slug,
            p.name || CASE WHEN COUNT(*) OVER (PARTITION BY p.id) > 1 THEN ' (' || v.name || ')' ELSE '' END AS name,
            s.slug AS subcategory,
            v.price_kobo AS "priceKobo",
            CASE WHEN i.quantity_on_hand > i.low_stock_threshold THEN 'in_stock'
                 WHEN i.quantity_on_hand > 0 THEN 'low_stock'
                 ELSE 'out_of_stock' END AS availability,
            (SELECT image_url FROM product_images WHERE product_id = p.id ORDER BY is_primary DESC, display_order LIMIT 1) AS "imageUrl",
            -- Specs as { slug: value }, or { slug: [values] } for specs with several (compatible platforms)
            COALESCE((
              SELECT json_object_agg(x.slug, x.val) FROM (
                SELECT a.slug,
                       CASE WHEN a.is_multi_value
                            THEN to_jsonb(array_agg(COALESCE(pav.text_value, trim_scale(pav.numeric_value)::text) ORDER BY pav.id))
                            ELSE to_jsonb(min(COALESCE(pav.text_value, trim_scale(pav.numeric_value)::text))) END AS val
                FROM product_attribute_values pav
                JOIN attributes a ON a.id = pav.attribute_id
                WHERE pav.product_id = p.id
                GROUP BY a.slug, a.is_multi_value
              ) x
            ), '{}'::json) AS attrs
     FROM product_variants v
     JOIN products p ON p.id = v.product_id AND p.status = 'published'
     JOIN subcategories s ON s.id = p.subcategory_id AND s.is_active
     LEFT JOIN inventory i ON i.variant_id = v.id
     WHERE v.is_active AND s.slug = ANY($1)
     ORDER BY p.name, v.price_kobo`,
    [subcategories],
  );
  return rows;
}
