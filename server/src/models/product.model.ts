import { pool } from "../database/db";

export type Availability = "in_stock" | "low_stock" | "out_of_stock";

export type ProductSummary = {
  id: number;
  name: string;
  slug: string;
  brand: string | null;
  minPriceKobo: number;
  maxPriceKobo: number;
  compareAtPriceKobo: number | null;
  imageUrl: string | null;
  imageAlt: string | null;
  availability: Availability;
};

export const SORTS = {
  recommended: `(stock.availability = 'out_of_stock'), p.created_at DESC`, // in-stock first
  price_asc: "price.min_price ASC",
  price_desc: "price.min_price DESC",
  newest: "p.created_at DESC",
} as const;

export type SortOption = keyof typeof SORTS;

export type ProductFilters = {
  category?: string;
  subcategory?: string;
  brands?: string[];
  minPriceKobo?: number;
  maxPriceKobo?: number;
  inStock?: boolean;
  sort: SortOption;
  page: number;
  limit: number;
};

function buildWhere(f: Partial<ProductFilters>) {
  const where = [`p.status = 'published'`];
  const params: unknown[] = [];

  if (f.category) {
    params.push(f.category);
    where.push(`c.slug = $${params.length}`);
  }
  if (f.subcategory) {
    params.push(f.subcategory);
    where.push(`s.slug = $${params.length}`);
  }
  if (f.brands?.length) {
    params.push(f.brands);
    where.push(`b.slug = ANY($${params.length})`); // brand is any of the selected
  }
  if (f.minPriceKobo !== undefined) {
    params.push(f.minPriceKobo);
    where.push(`price.min_price >= $${params.length}`);
  }
  if (f.maxPriceKobo !== undefined) {
    params.push(f.maxPriceKobo);
    where.push(`price.min_price <= $${params.length}`);
  }
  if (f.inStock) {
    where.push(`stock.availability <> 'out_of_stock'`);
  }

  return { where: where.join(" AND "), params };
}

export const PRODUCT_JOINS = `
  FROM products p
  JOIN categories c ON c.id = p.category_id
  LEFT JOIN subcategories s ON s.id = p.subcategory_id
  LEFT JOIN brands b ON b.id = p.brand_id
  -- Lowest and highest active variant price (for "From ₦...")
  JOIN LATERAL (
    SELECT MIN(v.price_kobo) AS min_price,
           MAX(v.price_kobo) AS max_price,
           (array_agg(v.compare_at_price_kobo ORDER BY v.price_kobo))[1] AS compare_at
    FROM product_variants v
    WHERE v.product_id = p.id AND v.is_active
  ) price ON price.min_price IS NOT NULL
  -- Best availability across the product's variants
  JOIN LATERAL (
    SELECT CASE
      WHEN bool_or(i.quantity_on_hand > i.low_stock_threshold) THEN 'in_stock'
      WHEN bool_or(i.quantity_on_hand > 0) THEN 'low_stock'
      ELSE 'out_of_stock'
    END AS availability
    FROM product_variants v
    LEFT JOIN inventory i ON i.variant_id = v.id
    WHERE v.product_id = p.id AND v.is_active
  ) stock ON true
`;

// Everything a product card needs. Used by the shop listing and the homepage, so cards look the same everywhere.
export const SUMMARY_COLUMNS = `
  p.id, p.name, p.slug,
  b.name AS brand,
  price.min_price AS "minPriceKobo",
  price.max_price AS "maxPriceKobo",
  price.compare_at AS "compareAtPriceKobo",
  img.image_url AS "imageUrl",
  img.alt_text AS "imageAlt",
  stock.availability`;

// The product's main photo: the one marked primary, or the first one if none is.
export const PRIMARY_IMAGE_JOIN = `
  LEFT JOIN LATERAL (
    SELECT image_url, alt_text FROM product_images
    WHERE product_id = p.id
    ORDER BY is_primary DESC, display_order
    LIMIT 1
  ) img ON true`;

export async function findProducts(f: ProductFilters) {
  const { where, params } = buildWhere(f);
  params.push(f.limit, (f.page - 1) * f.limit);

  const { rows } = await pool.query<ProductSummary & { totalCount: number }>(
    `
    SELECT ${SUMMARY_COLUMNS},
      COUNT(*) OVER () AS "totalCount"  -- total matches before LIMIT, in the same query
    ${PRODUCT_JOINS}
    ${PRIMARY_IMAGE_JOIN}
    WHERE ${where}
    ORDER BY ${SORTS[f.sort]}, p.id
    LIMIT $${params.length - 1} OFFSET $${params.length}
    `,
    params,
  );

  const total = rows[0]?.totalCount ?? 0;
  const products: ProductSummary[] = rows.map(
    ({ totalCount, ...product }) => product,
  );
  return { products, total };
}

// Brands that have products in the current category/subcategory (for the brand filter)
export async function findBrandFacets(
  f: Pick<ProductFilters, "category" | "subcategory">,
) {
  const { where, params } = buildWhere({
    category: f.category,
    subcategory: f.subcategory,
  });
  const { rows } = await pool.query<{
    name: string;
    slug: string;
    count: number;
  }>(
    `
    SELECT b.name, b.slug, COUNT(*)::int AS count
    ${PRODUCT_JOINS}
    WHERE ${where} AND b.id IS NOT NULL
    GROUP BY b.id
    ORDER BY b.name
    `,
    params,
  );
  return rows;
}

//details of the product

export type Variant = {
  id: number;
  sku: string;
  name: string;
  priceKobo: number;
  compareAtPriceKobo: number | null;
  isDefault: boolean;
  availability: Availability;
  options: Record<string, string>; // e.g. { Colour: 'White' }
};

export type ProductImage = {
  id: number;
  variantId: number | null;
  url: string;
  alt: string;
};
export type Spec = { name: string; unit: string | null; value: string };

export type ProductDetail = {
  id: number;
  name: string;
  slug: string;
  description: string;
  brand: string | null;
  category: { name: string; slug: string };
  subcategory: { name: string; slug: string } | null;
  variants: Variant[];
  images: ProductImage[];
  specs: Spec[];
};

export async function findProductBySlug(
  slug: string,
): Promise<ProductDetail | null> {
  const { rows } = await pool.query(
    `
    SELECT p.id, p.name, p.slug, p.description,
           b.name AS brand,
           c.name AS "categoryName", c.slug AS "categorySlug",
           s.name AS "subcategoryName", s.slug AS "subcategorySlug"
    FROM products p
    JOIN categories c ON c.id = p.category_id
    LEFT JOIN subcategories s ON s.id = p.subcategory_id
    LEFT JOIN brands b ON b.id = p.brand_id
    WHERE p.slug = $1 AND p.status = 'published'
    `,
    [slug],
  );
  const product = rows[0];
  if (!product) return null;

  const [variants, images, specs] = await Promise.all([
    pool.query<Variant>(
      `
      SELECT v.id, v.sku, v.name,
             v.price_kobo AS "priceKobo",
             v.compare_at_price_kobo AS "compareAtPriceKobo",
             v.is_default AS "isDefault",
             CASE
               WHEN i.quantity_on_hand > i.low_stock_threshold THEN 'in_stock'
               WHEN i.quantity_on_hand > 0 THEN 'low_stock'
               ELSE 'out_of_stock'
             END AS availability,
             COALESCE(json_object_agg(ot.name, vov.value) FILTER (WHERE ot.id IS NOT NULL), '{}') AS options
      FROM product_variants v
      LEFT JOIN inventory i ON i.variant_id = v.id
      LEFT JOIN variant_option_values vov ON vov.variant_id = v.id
      LEFT JOIN option_types ot ON ot.id = vov.option_type_id
      WHERE v.product_id = $1 AND v.is_active
      GROUP BY v.id, i.quantity_on_hand, i.low_stock_threshold
      ORDER BY v.is_default DESC, v.price_kobo
      `,
      [product.id],
    ),
    pool.query<ProductImage>(
      `
      SELECT id, variant_id AS "variantId", image_url AS url, alt_text AS alt
      FROM product_images
      WHERE product_id = $1
      ORDER BY is_primary DESC, display_order
      `,
      [product.id],
    ),
    pool.query<Spec>(
      `
      SELECT a.name, a.unit,
             string_agg(
               COALESCE(pav.text_value, pav.numeric_value::text, CASE WHEN pav.boolean_value THEN 'Yes' ELSE 'No' END),
               ', ' ORDER BY pav.id
             ) AS value
      FROM product_attribute_values pav
      JOIN attributes a ON a.id = pav.attribute_id
      LEFT JOIN category_attributes ca ON ca.attribute_id = a.id AND ca.category_id = $2
      WHERE pav.product_id = $1
      GROUP BY a.id, ca.display_order
      ORDER BY ca.display_order NULLS LAST
      `,
      [product.id, await categoryIdFor(product.categorySlug)],
    ),
  ]);

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    brand: product.brand,
    category: { name: product.categoryName, slug: product.categorySlug },
    subcategory: product.subcategorySlug
      ? { name: product.subcategoryName, slug: product.subcategorySlug }
      : null,
    variants: variants.rows,
    images: images.rows,
    specs: specs.rows,
  };
}

async function categoryIdFor(slug: string): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(
    "SELECT id FROM categories WHERE slug = $1",
    [slug],
  );
  return rows[0].id;
}
