import type { PoolClient } from 'pg';
import { pool } from '../database/db';
import { slugify } from './adminProduct.model';

// The homepage looks these up by slug, so they can't be deleted
export const SYSTEM_COLLECTIONS = ['featured', 'new-releases'];

export async function findCollections() {
  const { rows } = await pool.query(`
    SELECT col.id, col.name, col.slug, col.description, col.is_active AS "isActive",
           (SELECT COUNT(*)::int FROM collection_products WHERE collection_id = col.id) AS "productCount",
           col.slug = ANY($1) AS "isSystem"
    FROM collections col
    ORDER BY col.slug = ANY($1) DESC, col.name
  `, [SYSTEM_COLLECTIONS]);
  return rows;
}

export async function findCollection(id: number) {
  const { rows } = await pool.query(
    `
    SELECT id, name, slug, description, is_active AS "isActive", slug = ANY($2) AS "isSystem"
    FROM collections WHERE id = $1
    `,
    [id, SYSTEM_COLLECTIONS],
  );
  if (!rows[0]) return null;

  const { rows: products } = await pool.query(
    `
    SELECT p.id, p.name, p.status,
           (SELECT image_url FROM product_images WHERE product_id = p.id ORDER BY is_primary DESC, display_order, id LIMIT 1) AS "imageUrl"
    FROM collection_products cp
    JOIN products p ON p.id = cp.product_id
    WHERE cp.collection_id = $1
    ORDER BY cp.display_order, p.name
    `,
    [id],
  );
  return { ...rows[0], products };
}

export async function insertCollection(db: PoolClient, name: string, description: string) {
  // "summer-deals", then "summer-deals-2"… until one is free
  const base = slugify(name);
  const { rows: taken } = await db.query<{ slug: string }>(`SELECT slug FROM collections WHERE slug = $1 OR slug LIKE $1 || '-%'`, [base]);
  const used = new Set(taken.map((t) => t.slug));
  let slug = base;
  for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;

  const { rows } = await db.query<{ id: number }>(
    `INSERT INTO collections (name, slug, description) VALUES ($1, $2, $3) RETURNING id`,
    [name, slug, description || null],
  );
  return rows[0].id;
}

export async function updateCollection(id: number, input: { name: string; description: string; isActive: boolean }) {
  const { rowCount } = await pool.query(
    `UPDATE collections SET name = $2, description = $3, is_active = $4 WHERE id = $1`,
    [id, input.name, input.description || null, input.isActive],
  );
  return Boolean(rowCount);
}

// Returns 'system' for the homepage's own collections, which stay
export async function deleteCollection(id: number) {
  const { rows } = await pool.query<{ slug: string }>(`SELECT slug FROM collections WHERE id = $1`, [id]);
  if (!rows[0]) return 'not_found' as const;
  if (SYSTEM_COLLECTIONS.includes(rows[0].slug)) return 'system' as const;
  await pool.query(`DELETE FROM collections WHERE id = $1`, [id]); // product links go with it; campaigns just lose the link
  return 'ok' as const;
}

// Added at the end. Adding something that's already there does nothing.
export async function addToCollection(collectionId: number, productId: number) {
  await pool.query(
    `
    INSERT INTO collection_products (collection_id, product_id, display_order)
    VALUES ($1, $2, (SELECT COALESCE(MAX(display_order), -1) + 1 FROM collection_products WHERE collection_id = $1))
    ON CONFLICT (collection_id, product_id) DO NOTHING
    `,
    [collectionId, productId],
  );
}

export async function removeFromCollection(collectionId: number, productId: number) {
  await pool.query(`DELETE FROM collection_products WHERE collection_id = $1 AND product_id = $2`, [collectionId, productId]);
}

// productIds arrive in the new order and must be exactly what's in the collection
export async function reorderCollection(db: PoolClient, collectionId: number, productIds: number[]) {
  const { rows } = await db.query<{ productId: number }>(
    `SELECT product_id AS "productId" FROM collection_products WHERE collection_id = $1 FOR UPDATE`,
    [collectionId],
  );
  const current = new Set(rows.map((r) => r.productId));
  if (current.size !== productIds.length || !productIds.every((id) => current.has(id))) return false;

  for (const [index, productId] of productIds.entries()) {
    await db.query(`UPDATE collection_products SET display_order = $3 WHERE collection_id = $1 AND product_id = $2`, [collectionId, productId, index]);
  }
  return true;
}