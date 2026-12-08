import type { PoolClient } from 'pg';
import { pool } from '../database/db';

export type AdminImage = { id: number; url: string; altText: string; isPrimary: boolean };

export async function findProductImages(productId: number, db: Pick<PoolClient, 'query'> = pool) {
  const { rows } = await db.query<AdminImage>(
    `
    SELECT id, image_url AS url, alt_text AS "altText", is_primary AS "isPrimary"
    FROM product_images WHERE product_id = $1
    ORDER BY display_order, id
    `,
    [productId],
  );
  return rows;
}

// Locks the product so two people changing its images at once take turns
export async function lockProductForImages(db: PoolClient, productId: number) {
  const { rows } = await db.query<{ name: string; count: number }>(
    `
    SELECT p.name, (SELECT COUNT(*)::int FROM product_images WHERE product_id = p.id) AS count
    FROM products p WHERE p.id = $1
    FOR UPDATE
    `,
    [productId],
  );
  return rows[0] ?? null;
}

// After any change: positions become 0, 1, 2… and the first image is the main one
async function tidy(db: PoolClient, productId: number) {
  await db.query(
    `
    UPDATE product_images pi
    SET display_order = o.rn - 1, is_primary = (o.rn = 1)
    FROM (SELECT id, ROW_NUMBER() OVER (ORDER BY display_order, id) AS rn FROM product_images WHERE product_id = $1) o
    WHERE pi.id = o.id
    `,
    [productId],
  );
  // Image changes count as an admin edit, so the importer leaves the product alone
  await db.query(`UPDATE products SET edited_in_admin = true WHERE id = $1`, [productId]);
}

export async function addImages(db: PoolClient, productId: number, urls: string[], altText: string) {
  for (const url of urls) {
    await db.query(
      `
      INSERT INTO product_images (product_id, image_url, alt_text, display_order)
      VALUES ($1, $2, $3, (SELECT COALESCE(MAX(display_order), -1) + 1 FROM product_images WHERE product_id = $1))
      `,
      [productId, url, altText],
    );
  }
  await tidy(db, productId);
}

// ids arrive in the new order; they must be exactly this product's images
export async function reorderImages(db: PoolClient, productId: number, ids: number[]) {
  const current = await findProductImages(productId, db);
  const same = current.length === ids.length && current.every((img) => ids.includes(img.id));
  if (!same) return false;

  for (const [index, id] of ids.entries()) {
    await db.query(`UPDATE product_images SET display_order = $3 WHERE id = $1 AND product_id = $2`, [id, productId, index]);
  }
  await tidy(db, productId);
  return true;
}

export async function setImageAlt(db: PoolClient, productId: number, imageId: number, altText: string) {
  const { rowCount } = await db.query(`UPDATE product_images SET alt_text = $3 WHERE id = $1 AND product_id = $2`, [imageId, productId, altText]);
  return Boolean(rowCount);
}

// Returns the removed image's URL, so its file can be deleted after the commit
export async function removeImage(db: PoolClient, productId: number, imageId: number) {
  const { rows } = await db.query<{ url: string }>(
    `DELETE FROM product_images WHERE id = $1 AND product_id = $2 RETURNING image_url AS url`,
    [imageId, productId],
  );
  if (!rows[0]) return null;
  await tidy(db, productId);
  return rows[0].url;
}