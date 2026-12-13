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
  platforms: string[]; // games only: every platform this game is sold on, e.g. ['PS5', 'Xbox Series X|S']
};

// Sorts use the column names the card query gives back, so they work both inside the
// "one card per game" step and in the final ORDER BY.

export const SORTS = {
  recommended: `(availability = 'out_of_stock'), "createdAt" DESC`, // in-stock first
  relevance: `relevance DESC`, // best search match first (search only)
  price_asc: `"minPriceKobo" ASC`,
  price_desc: `"minPriceKobo" DESC`,
  newest: `"createdAt" DESC`,
} as const;

export type SortOption = keyof typeof SORTS;

export type ProductFilters = {
  q?: string;
  category?: string;
  subcategory?: string;
  brands?: string[];
  minPriceKobo?: number;
  maxPriceKobo?: number;
  inStock?: boolean;
  specs?: Record<string, string[]>; // e.g. { panel_type: ['OLED', 'IPS'], refresh_rate_hz: ['240'] }
  sort: SortOption;
  page: number;
  limit: number;
};

// "rtx 507" -> "rtx:* & 507:*": every word has to appear, and each can be the start of a longer word.
// Only letters and numbers survive, so nothing a shopper types can break the query syntax.
function prefixQuery(q: string) {
  const words =
    q
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .match(/[a-z0-9]+/g) ?? [];
  return words
    .slice(0, 8)
    .map((w) => `${w}:*`)
    .join(" & ");
}

function buildWhere(f: Partial<ProductFilters>) {
  const where = [`p.status = 'published'`];
  const params: unknown[] = [];
  let relevance: string | null = null;

  if (f.q) {
    const tsq = prefixQuery(f.q);
    if (tsq) {
      params.push(tsq, f.q.toLowerCase());
      const t = `$${params.length - 1}`;
      const raw = `$${params.length}`;
      // A product matches on the words themselves, or closely enough to forgive a typo
      where.push(
        `(p.search_vector @@ to_tsquery('english', ${t}) OR word_similarity(unaccent(${raw}), p.search_text) > 0.45)`,
      );
      relevance = `(ts_rank(p.search_vector, to_tsquery('english', ${t})) + word_similarity(unaccent(${raw}), p.search_text))`;
    }
  }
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

  // Spec filters: within one spec any chosen value counts (OLED or IPS); across specs all must
  // match (OLED/IPS and 240Hz). Numbers are compared as text ("240"), so one check covers both kinds.
  for (const [slug, values] of Object.entries(f.specs ?? {})) {
    if (values.length === 0) continue;
    params.push(slug, values);
    where.push(`EXISTS (
      SELECT 1 FROM product_attribute_values pav
      JOIN attributes a ON a.id = pav.attribute_id AND a.slug = $${params.length - 1}
      WHERE pav.product_id = p.id
        AND COALESCE(pav.text_value, trim_scale(pav.numeric_value)::text, pav.boolean_value::text) = ANY($${params.length})
    )`);
  }

  return { where: where.join(" AND "), params, relevance };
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

// Games are imported once per platform ("1234:ps5", "1234:xbox"). The part before the colon
// is the same RAWG game, so that's what ties the versions together. Everything else is its own group.
// The prefixes stop RAWG game 1234 landing in the same group as our product 1234.
export const GROUP_KEY = `CASE WHEN p.source = 'rawg' THEN 'rawg:' || split_part(p.external_id, ':', 1) ELSE 'product:' || p.id END`;

// Everything a product card needs, plus the bits used to group game versions.
export const SUMMARY_COLUMNS = `
  p.id, p.name, p.slug,
  b.name AS brand,
  price.min_price AS "minPriceKobo",
  price.max_price AS "maxPriceKobo",
  price.compare_at AS "compareAtPriceKobo",
  img.image_url AS "imageUrl",
  img.alt_text AS "imageAlt",
  stock.availability,
  p.created_at AS "createdAt",
  ${GROUP_KEY} AS group_key,
  plat.label AS platform`;

// The card's main photo, and (for games) which platform this listing is for.
export const CARD_JOINS = `
  LEFT JOIN LATERAL (
    SELECT image_url, alt_text FROM product_images
    WHERE product_id = p.id
    ORDER BY is_primary DESC, display_order
    LIMIT 1
  ) img ON true
  LEFT JOIN LATERAL (
    SELECT pav.text_value AS label
    FROM product_attribute_values pav
    JOIN attributes a ON a.id = pav.attribute_id AND a.slug = 'platform'
    WHERE pav.product_id = p.id AND p.source = 'rawg'
    LIMIT 1
  ) plat ON true`;

// Wraps a card query so each game shows up once: it keeps the version that ranks first in
// `orderBy` and gives it the list of every platform the game is on.
export function oneCardPerGame(cardQuery: string, orderBy: string) {
  return `
    SELECT * FROM (
      SELECT x.*,
        ROW_NUMBER() OVER (PARTITION BY group_key ORDER BY ${orderBy}, id) AS rn,
        array_remove(array_agg(platform) OVER (PARTITION BY group_key), NULL) AS platforms
      FROM (${cardQuery}) x
    ) grouped
    WHERE rn = 1`;
}

// Picks only the card fields out of a row, leaving the grouping helpers behind.
export function toSummary(row: Record<string, unknown>): ProductSummary {
  const r = row as ProductSummary;
  return {
    id: r.id,
    name: r.name,
    slug: r.slug,
    brand: r.brand,
    minPriceKobo: r.minPriceKobo,
    maxPriceKobo: r.maxPriceKobo,
    compareAtPriceKobo: r.compareAtPriceKobo,
    imageUrl: r.imageUrl,
    imageAlt: r.imageAlt,
    availability: r.availability,
    platforms: (r.platforms ?? []).sort(),
  };
}

export async function findProducts(f: ProductFilters) {
  const { where, params, relevance } = buildWhere(f);
  params.push(f.limit, (f.page - 1) * f.limit);

  // Sorting by relevance only makes sense while searching
  const order =
    SORTS[f.sort === "relevance" && !relevance ? "recommended" : f.sort];
  const cardQuery = `SELECT ${SUMMARY_COLUMNS}${relevance ? `, ${relevance} AS relevance` : ""}
                     ${PRODUCT_JOINS} ${CARD_JOINS} WHERE ${where}`;

  const { rows } = await pool.query(
    `
    SELECT x.*, COUNT(*) OVER () AS "totalCount"  -- total cards before LIMIT, in the same query
    FROM (${oneCardPerGame(cardQuery, order)}) x
    ORDER BY ${order}, id
    LIMIT $${params.length - 1} OFFSET $${params.length}
    `,
    params,
  );

  return {
    products: rows.map(toSummary),
    total: Number(rows[0]?.totalCount ?? 0),
  };
}

// Brands that have products in the current category/subcategory (for the brand filter)
export async function findBrandFacets(
  f: Pick<ProductFilters, "q" | "category" | "subcategory">,
) {
  const { where, params } = buildWhere({
    q: f.q,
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

export type SpecFacet = {
  slug: string;
  name: string;
  unit: string | null;
  type: 'text' | 'number' | 'boolean';
  values: { value: string; count: number }[];
};

type FacetFilters = Omit<ProductFilters, 'sort' | 'page' | 'limit'>;

// The filters a category offers, with how many products each value has.
// Each spec's counts apply every other filter but not its own, so ticking OLED
// still shows how many IPS monitors there are instead of dropping them to 0.
export async function findSpecFacets(f: FacetFilters): Promise<SpecFacet[]> {
  if (!f.category) return []; // search results mix categories, so spec filters only make sense on a category page

  const { rows: attributes } = await pool.query<Omit<SpecFacet, 'values'>>(
    `
    SELECT a.slug, a.name, a.unit, a.value_type AS type
    FROM category_attributes ca
    JOIN attributes a ON a.id = ca.attribute_id
    JOIN categories c ON c.id = ca.category_id
    WHERE c.slug = $1 AND a.is_filterable
    ORDER BY ca.display_order
    `,
    [f.category],
  );

  const facets = await Promise.all(
    attributes.map(async (attr) => {
      const { [attr.slug]: _own, ...otherSpecs } = f.specs ?? {}; // everything except this spec's own selection
      const { where, params } = buildWhere({ ...f, specs: otherSpecs });
      params.push(attr.slug);

      const { rows } = await pool.query<{ value: string; count: number }>(
        `
        SELECT COALESCE(pav.text_value, trim_scale(pav.numeric_value)::text, pav.boolean_value::text) AS value,
               COUNT(DISTINCT ${GROUP_KEY})::int AS count  -- a game on three platforms counts once
        ${PRODUCT_JOINS}
        JOIN product_attribute_values pav ON pav.product_id = p.id
        JOIN attributes a ON a.id = pav.attribute_id AND a.slug = $${params.length}
        WHERE ${where}
        GROUP BY 1
        ORDER BY ${attr.type === 'number' ? 'MIN(pav.numeric_value)' : 'count DESC, 1'}
        `,
        params,
      );
      return { ...attr, values: rows };
    }),
  );

  // A filter with only one option filters nothing, unless it's already selected (then it must stay, to be unticked)
  return facets.filter((facet) => facet.values.length > 1 || (f.specs?.[facet.slug]?.length ?? 0) > 0);
}
// ---------- Product details ----------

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
export type PlatformVersion = { label: string; slug: string };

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
  platformVersions: PlatformVersion[]; // games: every platform version including this one. Empty otherwise.
};

export async function findProductBySlug(
  slug: string,
): Promise<ProductDetail | null> {
  const { rows } = await pool.query(
    `
    SELECT p.id, p.name, p.slug, p.description,
           b.name AS brand,
           c.id AS "categoryId", c.name AS "categoryName", c.slug AS "categorySlug",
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

  const [variants, images, specs, versions] = await Promise.all([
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
      [product.id, product.categoryId],
    ),
    // The other platform versions of the same game (same RAWG id), including this one
    pool.query<PlatformVersion>(
      `
      SELECT sib.slug, pav.text_value AS label
      FROM products me
      JOIN products sib
        ON sib.source = 'rawg'
       AND split_part(sib.external_id, ':', 1) = split_part(me.external_id, ':', 1)
       AND sib.status = 'published'
      JOIN product_attribute_values pav ON pav.product_id = sib.id
      JOIN attributes a ON a.id = pav.attribute_id AND a.slug = 'platform'
      WHERE me.id = $1 AND me.source = 'rawg'
      ORDER BY label
      `,
      [product.id],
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
    platformVersions: versions.rows,
  };
}
