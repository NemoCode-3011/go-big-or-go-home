import { pool } from "../database/db";
import type { PoolClient } from "pg";

export type Discount = {
  id: number;
  code: string;
  type: "percentage" | "fixed";
  value: number;
  minSubtotalKobo: number;
  usageLimit: number | null;
  perCustomerLimit: number | null;
  usedCount: number;
  startsAt: Date | null;
  endsAt: Date | null;
  isActive: boolean;
};

export async function findDiscountByCode(
  code: string,
): Promise<Discount | null> {
  const { rows } = await pool.query<Discount>(
    `
    SELECT id, code, type, value,
           min_subtotal_kobo AS "minSubtotalKobo",
           usage_limit AS "usageLimit",
           per_customer_limit AS "perCustomerLimit",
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

// Closes this person's earlier unpaid checkouts that used the same code, releasing their stock.
// Someone retrying after leaving Paystack gets a fresh attempt; nobody keeps two live claims on one code.
async function closeEarlierCheckouts(
  client: PoolClient,
  code: string,
  email: string,
) {
  const { rows } = await client.query<{ id: number }>(
    `
    UPDATE orders SET payment_status = 'abandoned', updated_at = now()
    WHERE discount_code = $1 AND lower(email) = lower($2) AND payment_status = 'pending'
    RETURNING id
    `,
    [code, email],
  );
  if (!rows.length) return;
  const ids = rows.map((r) => r.id);
  await client.query(
    `UPDATE payments SET status = 'abandoned', gateway_response = 'Replaced by a newer checkout', updated_at = now()
     WHERE order_id = ANY($1) AND status = 'pending'`,
    [ids],
  );
  await client.query(
    `UPDATE stock_reservations SET status = 'released' WHERE order_id = ANY($1) AND status = 'active'`,
    [ids],
  );
}

// Runs inside the checkout transaction, after the stock check. Returns why the code can't be
// used, or null. The row lock means two checkouts can't both claim the last use.
export async function claimDiscount(
  client: PoolClient,
  code: string,
  email: string,
): Promise<string | null> {
  const { rows } = await client.query<{
    usageLimit: number | null;
    perCustomerLimit: number | null;
    usedCount: number;
    isActive: boolean;
    startsAt: Date | null;
    endsAt: Date | null;
  }>(
    `
    SELECT usage_limit AS "usageLimit", per_customer_limit AS "perCustomerLimit", used_count AS "usedCount",
           is_active AS "isActive", starts_at AS "startsAt", ends_at AS "endsAt"
    FROM discounts WHERE code = $1
    FOR UPDATE
    `,
    [code],
  );
  const d = rows[0];
  const now = new Date();
  if (
    !d ||
    !d.isActive ||
    (d.startsAt && d.startsAt > now) ||
    (d.endsAt && d.endsAt <= now)
  ) {
    return "This code isn’t valid any more.";
  }

  await closeEarlierCheckouts(client, code, email);

  const { rows: counts } = await client.query<{
    pending: number;
    usedByThem: number;
  }>(
    `
    SELECT
      -- Every checkout still waiting for payment; old claims are released by reconciliation.
      (SELECT COUNT(*) FROM orders
        WHERE discount_code = $1 AND payment_status = 'pending')::int AS pending,
      -- Times this email has already used it successfully
      (SELECT COUNT(*) FROM discount_redemptions r JOIN discounts dd ON dd.id = r.discount_id
        WHERE dd.code = $1 AND lower(r.email) = lower($2))::int AS "usedByThem"
    `,
    [code, email],
  );
  const { pending, usedByThem } = counts[0];

  if (d.usageLimit !== null && d.usedCount + pending >= d.usageLimit) {
    return "This code has just been used up.";
  }
  if (d.perCustomerLimit !== null && usedByThem >= d.perCustomerLimit) {
    return d.perCustomerLimit === 1
      ? "You’ve already used this code."
      : `You’ve already used this code ${d.perCustomerLimit} times, the most allowed.`;
  }
  return null;
}
