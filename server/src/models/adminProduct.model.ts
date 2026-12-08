import type { PoolClient } from "pg";
import { pool } from "../database/db";

export const PRODUCT_STATUSES = ["draft", "published", "archived"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

// Thrown inside a save to stop and roll everything back, with a message for the admin
export class ProductSaveError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function findAdminProducts(opts: {
  q: string;
  status: ProductStatus | null;
  categoryId: number | null;
  page: number;
  pageSize: number;
}) {
  const where: string[] = [];
  const params: unknown[] = [];
  const add = (sql: string, value: unknown) => {
    params.push(value);
    where.push(sql.replaceAll("$?", `$${params.length}`));
  };

  if (opts.q) {
    add(
      `(p.name ILIKE $? OR EXISTS (SELECT 1 FROM product_variants s WHERE s.product_id = p.id AND s.sku ILIKE $?))`,
      `%${opts.q}%`,
    );
  }
  if (opts.status) add(`p.status = $?`, opts.status);
  if (opts.categoryId) add(`p.category_id = $?`, opts.categoryId);

  params.push(opts.pageSize, (opts.page - 1) * opts.pageSize);

  const { rows } = await pool.query(
    `
    SELECT p.id, p.name, p.slug, p.status, p.source, p.edited_in_admin AS "editedInAdmin", p.updated_at AS "updatedAt",
           c.name AS "categoryName", b.name AS "brandName",
           (SELECT image_url FROM product_images WHERE product_id = p.id
             ORDER BY is_primary DESC, display_order, id LIMIT 1) AS "imageUrl",
           v.min_price AS "minPriceKobo", v.max_price AS "maxPriceKobo",
           v.variant_count AS "variantCount", v.stock,
           COUNT(*) OVER ()::int AS "totalCount"
    FROM products p
    JOIN categories c ON c.id = p.category_id
    LEFT JOIN brands b ON b.id = p.brand_id
    LEFT JOIN LATERAL (
      SELECT MIN(pv.price_kobo) AS min_price, MAX(pv.price_kobo) AS max_price,
             COUNT(*)::int AS variant_count, COALESCE(SUM(i.quantity_on_hand), 0)::int AS stock
      FROM product_variants pv
      LEFT JOIN inventory i ON i.variant_id = pv.id
      WHERE pv.product_id = p.id AND pv.is_active
    ) v ON true
    ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
    ORDER BY p.updated_at DESC
    LIMIT $${params.length - 1} OFFSET $${params.length}
    `,
    params,
  );

  const total = rows[0]?.totalCount ?? 0;
  return { products: rows.map(({ totalCount, ...row }) => row), total };
}

// ---------- Everything the edit form needs for its dropdowns ----------

export async function findProductFormMeta() {
  const [categories, subcategories, brands, optionTypes, categoryAttributes] =
    await Promise.all([
      pool.query(
        `SELECT id, name FROM categories ORDER BY display_order, name`,
      ),
      pool.query(
        `SELECT id, category_id AS "categoryId", name FROM subcategories ORDER BY display_order, name`,
      ),
      pool.query(`SELECT id, name FROM brands ORDER BY name`),
      pool.query(`SELECT id, name FROM option_types ORDER BY name`),
      pool.query(`
      SELECT ca.category_id AS "categoryId", a.id, a.name, a.value_type AS "valueType", a.unit,
             a.is_multi_value AS "multi"
      FROM category_attributes ca
      JOIN attributes a ON a.id = ca.attribute_id
      ORDER BY ca.display_order, a.name
    `),
    ]);
  return {
    categories: categories.rows,
    subcategories: subcategories.rows,
    brands: brands.rows,
    optionTypes: optionTypes.rows,
    categoryAttributes: categoryAttributes.rows,
  };
}

export async function findAdminProduct(id: number) {
  const { rows } = await pool.query(
    `
    SELECT id, name, slug, description, status, category_id AS "categoryId", subcategory_id AS "subcategoryId",
           brand_id AS "brandId", source, external_id AS "externalId", edited_in_admin AS "editedInAdmin",
           updated_at AS "updatedAt"
    FROM products WHERE id = $1
    `,
    [id],
  );
  if (!rows[0]) return null;

  const [variants, specs] = await Promise.all([
    pool.query(
      `
      SELECT v.id, v.sku, v.name, v.price_kobo AS "priceKobo", v.compare_at_price_kobo AS "compareAtPriceKobo",
             v.is_default AS "isDefault", v.is_active AS "isActive",
             COALESCE(i.quantity_on_hand, 0) AS stock,
             COALESCE(json_agg(json_build_object('optionTypeId', o.option_type_id, 'value', o.value))
                      FILTER (WHERE o.variant_id IS NOT NULL), '[]') AS options
      FROM product_variants v
      LEFT JOIN inventory i ON i.variant_id = v.id
      LEFT JOIN variant_option_values o ON o.variant_id = v.id
      WHERE v.product_id = $1
      GROUP BY v.id, i.quantity_on_hand
      ORDER BY v.is_default DESC, v.id
      `,
      [id],
    ),
    // Every value as text: numbers and true/false come back as strings, the form edits them as text
    pool.query(
      `
      SELECT a.id AS "attributeId", a.name, a.value_type AS "valueType", a.unit, a.is_multi_value AS "multi",
             json_agg(COALESCE(pav.text_value, trim_scale(pav.numeric_value)::text, pav.boolean_value::text) ORDER BY pav.id) AS values
      FROM product_attribute_values pav
      JOIN attributes a ON a.id = pav.attribute_id
      WHERE pav.product_id = $1
      GROUP BY a.id
      `,
      [id],
    ),
  ]);

  return { ...rows[0], variants: variants.rows, specs: specs.rows };
}

// ---------- Creating ----------

export const slugify = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // é → e
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "product";

// "ps5-controller", then "ps5-controller-2", "-3"… until one is free
async function uniqueSlug(db: PoolClient, base: string) {
  const { rows } = await db.query<{ slug: string }>(
    `SELECT slug FROM products WHERE slug = $1 OR slug LIKE $1 || '-%'`,
    [base],
  );
  const taken = new Set(rows.map((r) => r.slug));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

// A new product starts as a draft with one "Standard" variant, so the edit page always has something to work with
export async function createDraftProduct(
  db: PoolClient,
  input: { name: string; categoryId: number },
) {
  const slug = await uniqueSlug(db, slugify(input.name));
  const { rows } = await db.query<{ id: number }>(
    `
    INSERT INTO products (category_id, name, slug, status, source, edited_in_admin)
    VALUES ($1, $2, $3, 'draft', 'manual', true)
    RETURNING id
    `,
    [input.categoryId, input.name, slug],
  );
  const productId = rows[0].id;

  const { rows: variant } = await db.query<{ id: number }>(
    `INSERT INTO product_variants (product_id, sku, name, price_kobo, is_default) VALUES ($1, $2, 'Standard', 0, true) RETURNING id`,
    [productId, `GBGH-P${productId}`],
  );
  await db.query(`INSERT INTO inventory (variant_id) VALUES ($1)`, [
    variant[0].id,
  ]);
  return productId;
}

// ---------- Saving ----------

export type VariantInput = {
  id?: number;
  sku: string;
  name: string;
  priceKobo: number;
  compareAtPriceKobo: number | null;
  isDefault: boolean;
  isActive: boolean;
  options: { optionTypeId: number; value: string }[];
};

export type ProductInput = {
  name: string;
  slug: string;
  description: string;
  categoryId: number;
  subcategoryId: number | null;
  brandId: number | null;
  status: ProductStatus;
  specs: { attributeId: number; values: string[] }[];
  variants: VariantInput[];
};

export async function saveProduct(
  db: PoolClient,
  id: number,
  input: ProductInput,
) {
  const { rowCount } = await db.query(
    `SELECT 1 FROM products WHERE id = $1 FOR UPDATE`,
    [id],
  );
  if (!rowCount)
    throw new ProductSaveError(404, "NOT_FOUND", "Product not found.");

  await db.query(
    `
    UPDATE products SET name = $2, slug = $3, description = $4, category_id = $5, subcategory_id = $6,
           brand_id = $7, status = $8, edited_in_admin = true, updated_at = now()
    WHERE id = $1
    `,
    [
      id,
      input.name,
      input.slug,
      input.description,
      input.categoryId,
      input.subcategoryId,
      input.brandId,
      input.status,
    ],
  );

  // Clear the old default first: only one default is allowed at a time, even mid-save
  await db.query(
    `UPDATE product_variants SET is_default = false WHERE product_id = $1`,
    [id],
  );

  for (const v of input.variants) {
    let variantId = v.id;
    if (variantId) {
      const updated = await db.query(
        `
        UPDATE product_variants SET sku = $3, name = $4, price_kobo = $5, compare_at_price_kobo = $6,
               is_default = $7, is_active = $8, updated_at = now()
        WHERE id = $1 AND product_id = $2
        `,
        [
          variantId,
          id,
          v.sku,
          v.name,
          v.priceKobo,
          v.compareAtPriceKobo,
          v.isDefault,
          v.isActive,
        ],
      );
      if (!updated.rowCount)
        throw new ProductSaveError(
          400,
          "BAD_VARIANT",
          "One of the variants doesn't belong to this product.",
        );
    } else {
      const { rows } = await db.query<{ id: number }>(
        `
        INSERT INTO product_variants (product_id, sku, name, price_kobo, compare_at_price_kobo, is_default, is_active)
        VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id
        `,
        [
          id,
          v.sku,
          v.name,
          v.priceKobo,
          v.compareAtPriceKobo,
          v.isDefault,
          v.isActive,
        ],
      );
      variantId = rows[0].id;
      await db.query(`INSERT INTO inventory (variant_id) VALUES ($1)`, [
        variantId,
      ]); // starts at 0; stock is set on the Inventory page
    }

    await db.query(`DELETE FROM variant_option_values WHERE variant_id = $1`, [
      variantId,
    ]);
    for (const o of v.options) {
      await db.query(
        `INSERT INTO variant_option_values (variant_id, option_type_id, value) VALUES ($1, $2, $3)`,
        [variantId, o.optionTypeId, o.value],
      );
    }
  }

  await saveSpecs(db, id, input.specs);
  if (input.status === "published") {
    const { rows } = await db.query<{ ok: boolean }>(
      `SELECT EXISTS (SELECT 1 FROM product_images WHERE product_id = $1) AS ok`,
      [id],
    );
    if (!rows[0]?.ok)
      throw new ProductSaveError(
        400,
        "NO_IMAGE",
        "Add at least one image before publishing.",
      );
  }
  await db.query(`SELECT refresh_product_search($1::bigint[])`, [[id]]); // keep search in step with the edit
}

// Specs are replaced as a set. Each value goes in the right column for its attribute's type.
async function saveSpecs(
  db: PoolClient,
  productId: number,
  specs: ProductInput["specs"],
) {
  await db.query(`DELETE FROM product_attribute_values WHERE product_id = $1`, [
    productId,
  ]);
  const filled = specs.filter((s) => s.values.some((v) => v !== ""));
  if (!filled.length) return;

  const { rows: attrs } = await db.query<{
    id: number;
    name: string;
    valueType: "text" | "number" | "boolean";
  }>(
    `SELECT id, name, value_type AS "valueType" FROM attributes WHERE id = ANY($1)`,
    [filled.map((s) => s.attributeId)],
  );
  const byId = new Map(attrs.map((a) => [a.id, a]));

  for (const spec of filled) {
    const attr = byId.get(spec.attributeId);
    if (!attr)
      throw new ProductSaveError(
        400,
        "BAD_SPEC",
        "One of the specs no longer exists. Reload and try again.",
      );

    for (const raw of spec.values.filter((v) => v !== "")) {
      let column: "text_value" | "numeric_value" | "boolean_value" =
        "text_value";
      let value: string | number | boolean = raw;

      if (attr.valueType === "number") {
        const n = Number(raw);
        if (!Number.isFinite(n))
          throw new ProductSaveError(
            400,
            "BAD_SPEC",
            `${attr.name} must be a number.`,
          );
        column = "numeric_value";
        value = n;
      } else if (attr.valueType === "boolean") {
        if (raw !== "true" && raw !== "false")
          throw new ProductSaveError(
            400,
            "BAD_SPEC",
            `${attr.name} must be Yes or No.`,
          );
        column = "boolean_value";
        value = raw === "true";
      }

      await db.query(
        `INSERT INTO product_attribute_values (product_id, attribute_id, ${column}) VALUES ($1, $2, $3)`,
        [productId, attr.id, value],
      );
    }
  }
}

// Only products that never sold can be deleted. Anything with orders or stock history gets
// archived instead, so the records behind old orders stay intact.
export async function deleteProduct(db: PoolClient, id: number) {
  const { rows } = await db.query<{ name: string }>(
    `SELECT name FROM products WHERE id = $1 FOR UPDATE`,
    [id],
  );
  if (!rows[0])
    throw new ProductSaveError(404, "NOT_FOUND", "Product not found.");

  const { rows: history } = await db.query<{ used: boolean }>(
    `
    SELECT EXISTS (SELECT 1 FROM order_items WHERE product_id = $1)
        OR EXISTS (SELECT 1 FROM inventory_movements m JOIN product_variants v ON v.id = m.variant_id WHERE v.product_id = $1)
        OR EXISTS (SELECT 1 FROM stock_reservations r JOIN product_variants v ON v.id = r.variant_id WHERE v.product_id = $1)
      AS used
    `,
    [id],
  );
  if (history[0].used) {
    throw new ProductSaveError(
      409,
      "HAS_HISTORY",
      "This product has orders or stock history, so it can't be deleted. Archive it instead: it leaves the store, and old orders stay intact.",
    );
  }

  // Note the image links first: once the product is gone, so are its image rows
  const { rows: images } = await db.query<{ url: string }>(
    `SELECT image_url AS url FROM product_images WHERE product_id = $1`,
    [id],
  );

  await db.query(`DELETE FROM products WHERE id = $1`, [id]);
  return { name: rows[0].name, imageUrls: images.map((i) => i.url) };
}
