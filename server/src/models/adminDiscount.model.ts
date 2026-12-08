import type { PoolClient } from 'pg';
import { pool } from '../database/db';

// A code's state comes from its settings and today's date, so it's never out of date
const STATE = `
  CASE WHEN NOT d.is_active THEN 'off'
       WHEN d.starts_at > now() THEN 'scheduled'
       WHEN d.ends_at <= now() THEN 'ended'
       WHEN d.usage_limit IS NOT NULL AND d.used_count >= d.usage_limit THEN 'used up'
       ELSE 'live' END`;

const COLUMNS = `
  d.id, d.code, d.type, d.value, d.min_subtotal_kobo AS "minSubtotalKobo",
  d.usage_limit AS "usageLimit", d.per_customer_limit AS "perCustomerLimit", d.used_count AS "usedCount",
  d.starts_at AS "startsAt", d.ends_at AS "endsAt", d.is_active AS "isActive", d.created_at AS "createdAt",
  ${STATE} AS state`;

export async function findDiscounts(q: string) {
  const { rows } = await pool.query(
    `
    SELECT ${COLUMNS} FROM discounts d
    WHERE $1 = '' OR d.code ILIKE '%' || $1 || '%'
    ORDER BY d.is_active DESC, d.created_at DESC
    LIMIT 200
    `,
    [q],
  );
  return rows;
}

export async function findDiscount(id: number) {
  const { rows } = await pool.query(`SELECT ${COLUMNS} FROM discounts d WHERE d.id = $1`, [id]);
  if (!rows[0]) return null;

  const { rows: redemptions } = await pool.query(
    `
    SELECT o.reference, r.email, r.created_at AS "createdAt",
           o.discount_kobo AS "discountKobo", o.total_kobo AS "totalKobo"
    FROM discount_redemptions r
    JOIN orders o ON o.id = r.order_id
    WHERE r.discount_id = $1
    ORDER BY r.created_at DESC
    LIMIT 50
    `,
    [id],
  );
  return { ...rows[0], redemptions };
}

export type DiscountInput = {
  code: string;
  type: 'percentage' | 'fixed';
  value: number;
  minSubtotalKobo: number;
  usageLimit: number | null;
  perCustomerLimit: number | null;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
};

const values = (d: DiscountInput) => [
  d.code, d.type, d.value, d.minSubtotalKobo, d.usageLimit, d.perCustomerLimit, d.startsAt, d.endsAt, d.isActive,
];

export async function insertDiscount(db: PoolClient, input: DiscountInput) {
  const { rows } = await db.query<{ id: number }>(
    `
    INSERT INTO discounts (code, type, value, min_subtotal_kobo, usage_limit, per_customer_limit, starts_at, ends_at, is_active)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    RETURNING id
    `,
    values(input),
  );
  return rows[0].id;
}

// Locked first, so a checkout using the code at the same moment can't slip past these checks
export async function updateDiscount(db: PoolClient, id: number, input: DiscountInput) {
  const { rows } = await db.query<{ code: string; type: string; usedCount: number }>(
    `SELECT code, type, used_count AS "usedCount" FROM discounts WHERE id = $1 FOR UPDATE`,
    [id],
  );
  const current = rows[0];
  if (!current) return 'not_found' as const;
  if (current.usedCount > 0 && (current.code !== input.code || current.type !== input.type)) return 'locked' as const;
  if (input.usageLimit !== null && input.usageLimit < current.usedCount) return 'below_used' as const;

  await db.query(
    `
    UPDATE discounts SET code = $2, type = $3, value = $4, min_subtotal_kobo = $5, usage_limit = $6,
           per_customer_limit = $7, starts_at = $8, ends_at = $9, is_active = $10, updated_at = now()
    WHERE id = $1
    `,
    [id, ...values(input)],
  );
  return 'ok' as const;
}

export async function setDiscountActive(id: number, isActive: boolean) {
  const { rowCount } = await pool.query(`UPDATE discounts SET is_active = $2, updated_at = now() WHERE id = $1`, [id, isActive]);
  return Boolean(rowCount);
}