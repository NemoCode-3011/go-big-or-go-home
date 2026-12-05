import { pool } from '../database/db';

export type Discount = {
  id: number;
  code: string;
  type: 'percentage' | 'fixed';
  value: number;
  minSubtotalKobo: number;
  usageLimit: number | null;
  usedCount: number;
  startsAt: Date | null;
  endsAt: Date | null;
  isActive: boolean;
};

export async function findDiscountByCode(code: string): Promise<Discount | null> {
  const { rows } = await pool.query<Discount>(
    `
    SELECT id, code, type, value,
           min_subtotal_kobo AS "minSubtotalKobo",
           usage_limit AS "usageLimit",
           used_count AS "usedCount",
           starts_at AS "startsAt",
           ends_at AS "endsAt",
           is_active AS "isActive"
    FROM discounts WHERE code = $1
    `,
    [code],
  );
  return rows[0] ?? null;
}