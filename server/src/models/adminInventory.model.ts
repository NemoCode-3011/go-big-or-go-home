import type { PoolClient } from 'pg';
import { pool } from '../database/db';

export const STOCK_FILTERS = ['low', 'out', 'all'] as const;
export type StockFilter = (typeof STOCK_FILTERS)[number];

const FILTER_WHERE: Record<StockFilter, string> = {
  low: 'i.quantity_on_hand <= i.low_stock_threshold',
  out: 'i.quantity_on_hand = 0',
  all: 'TRUE',
};

export async function findInventory(opts: { filter: StockFilter; q: string; page: number; pageSize: number }) {
  const params: unknown[] = [];
  let where = `v.is_active AND p.status <> 'archived' AND ${FILTER_WHERE[opts.filter]}`;
  if (opts.q) {
    params.push(`%${opts.q}%`);
    where += ` AND (p.name ILIKE $${params.length} OR v.sku ILIKE $${params.length})`;
  }
  params.push(opts.pageSize, (opts.page - 1) * opts.pageSize);

  const { rows } = await pool.query(
    `
    SELECT v.id AS "variantId", p.id AS "productId", p.name AS "productName", v.name AS "variantName", v.sku,
           p.status AS "productStatus",
           (SELECT image_url FROM product_images WHERE product_id = p.id ORDER BY is_primary DESC, display_order, id LIMIT 1) AS "imageUrl",
           i.quantity_on_hand AS "onHand", i.low_stock_threshold AS threshold,
           COALESCE(r.held, 0)::int AS held,
           COUNT(*) OVER ()::int AS "totalCount"
    FROM product_variants v
    JOIN products p ON p.id = v.product_id
    JOIN inventory i ON i.variant_id = v.id
    LEFT JOIN LATERAL (
      SELECT SUM(quantity) AS held FROM stock_reservations
      WHERE variant_id = v.id AND status = 'active' AND expires_at > now()
    ) r ON true
    WHERE ${where}
    ORDER BY (i.quantity_on_hand <= i.low_stock_threshold) DESC, i.quantity_on_hand ASC, p.name, v.name
    LIMIT $${params.length - 1} OFFSET $${params.length}
    `,
    params,
  );

  const total = rows[0]?.totalCount ?? 0;
  return { items: rows.map(({ totalCount, ...row }) => row), total };
}

// Numbers on the tabs
export async function findStockCounts() {
  const { rows } = await pool.query<{ low: number; out: number }>(`
    SELECT COUNT(*) FILTER (WHERE i.quantity_on_hand <= i.low_stock_threshold)::int AS low,
           COUNT(*) FILTER (WHERE i.quantity_on_hand = 0)::int AS out
    FROM inventory i
    JOIN product_variants v ON v.id = i.variant_id
    JOIN products p ON p.id = v.product_id
    WHERE v.is_active AND p.status <> 'archived'
  `);
  return rows[0];
}

export async function findStockHistory(variantId: number) {
  const { rows } = await pool.query(
    `
    SELECT m.id, m.quantity_change AS change, m.reason, m.note, m.created_at AS "createdAt",
           u.first_name || ' ' || u.last_name AS "staffName", o.reference AS "orderReference"
    FROM inventory_movements m
    LEFT JOIN users u ON u.id = m.admin_user_id
    LEFT JOIN orders o ON o.id = m.order_id
    WHERE m.variant_id = $1
    ORDER BY m.created_at DESC, m.id DESC
    LIMIT 50
    `,
    [variantId],
  );
  return rows;
}

export type AdjustReason = 'restock' | 'damaged' | 'correction';

// What staff typed means something different for each reason:
// restock adds it, damaged removes it, correction sets the count to it
export async function adjustStock(
  db: PoolClient,
  variantId: number,
  input: { reason: AdjustReason; quantity: number; note: string },
  adminUserId: number,
) {
  // Locked: a sale finishing at the same moment waits, so the count we change is the real one
  const { rows } = await db.query<{ onHand: number }>(
    `SELECT quantity_on_hand AS "onHand" FROM inventory WHERE variant_id = $1 FOR UPDATE`,
    [variantId],
  );
  if (!rows[0]) return { kind: 'not_found' as const };
  const onHand = rows[0].onHand;

  const change =
    input.reason === 'restock' ? input.quantity : input.reason === 'damaged' ? -input.quantity : input.quantity - onHand;
  if (change === 0) return { kind: 'no_change' as const };
  if (onHand + change < 0) return { kind: 'too_low' as const, onHand };

  // The table's reasons are fixed (restock/adjustment/…), so the finer detail goes in the note
  const label = input.reason === 'damaged' ? 'Damaged or lost' : input.reason === 'correction' ? `Count correction (was ${onHand})` : null;
  const note = [label, input.note.trim()].filter(Boolean).join(': ') || null;

  await db.query(`UPDATE inventory SET quantity_on_hand = quantity_on_hand + $2, updated_at = now() WHERE variant_id = $1`, [variantId, change]);
  await db.query(
    `
    INSERT INTO inventory_movements (variant_id, quantity_change, reason, admin_user_id, note)
    VALUES ($1, $2, $3, $4, $5)
    `,
    [variantId, change, input.reason === 'restock' ? 'restock' : 'adjustment', adminUserId, note],
  );
  return { kind: 'ok' as const, onHand: onHand + change };
}

export async function setThreshold(variantId: number, threshold: number) {
  const { rowCount } = await pool.query(
    `UPDATE inventory SET low_stock_threshold = $2, updated_at = now() WHERE variant_id = $1`,
    [variantId, threshold],
  );
  return Boolean(rowCount);
}