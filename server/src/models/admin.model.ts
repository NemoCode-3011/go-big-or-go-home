import type { PoolClient } from 'pg';
import { pool } from '../database/db';

// "Today" means today in Lagos, not in UTC, so late-evening orders land on the right day
const LAGOS_TODAY = `(date_trunc('day', now() AT TIME ZONE 'Africa/Lagos') AT TIME ZONE 'Africa/Lagos')`;

// ---------- Overview ----------

export async function findOverview() {
  const [today, days, attention, lowStock, latest, newsletter] = await Promise.all([
    pool.query<{ orders: number; revenueKobo: number }>(`
      SELECT COUNT(*)::int AS orders, COALESCE(SUM(total_kobo), 0)::bigint AS "revenueKobo"
      FROM orders
      WHERE payment_status = 'successful' AND paid_at >= ${LAGOS_TODAY}
    `),
    // Every one of the last 14 days, including days with no sales (generate_series fills the gaps)
    pool.query<{ day: string; orders: number; revenueKobo: number }>(`
      SELECT to_char(d, 'YYYY-MM-DD') AS day,
             COUNT(o.id)::int AS orders,
             COALESCE(SUM(o.total_kobo), 0)::bigint AS "revenueKobo"
      FROM generate_series(
             date_trunc('day', now() AT TIME ZONE 'Africa/Lagos') - interval '13 days',
             date_trunc('day', now() AT TIME ZONE 'Africa/Lagos'),
             interval '1 day'
           ) AS d
      LEFT JOIN orders o
        ON o.payment_status = 'successful'
       AND (o.paid_at AT TIME ZONE 'Africa/Lagos')::date = d::date
      GROUP BY d
      ORDER BY d
    `),
    pool.query<{ toShip: number; openPaymentIssues: number; lowStock: number }>(`
      SELECT
        (SELECT COUNT(*)::int FROM orders
          WHERE payment_status = 'successful' AND fulfilment_status IN ('pending', 'processing')) AS "toShip",
        (SELECT COUNT(*)::int FROM payment_discrepancies WHERE status = 'open') AS "openPaymentIssues",
        (SELECT COUNT(*)::int FROM inventory i
          JOIN product_variants v ON v.id = i.variant_id AND v.is_active
          JOIN products p ON p.id = v.product_id AND p.status = 'published'
          WHERE i.quantity_on_hand <= i.low_stock_threshold) AS "lowStock"
    `),
    pool.query(`
      SELECT v.id AS "variantId", p.name AS "productName", v.name AS "variantName", v.sku, p.slug,
             i.quantity_on_hand AS stock, i.low_stock_threshold AS threshold
      FROM inventory i
      JOIN product_variants v ON v.id = i.variant_id AND v.is_active
      JOIN products p ON p.id = v.product_id AND p.status = 'published'
      WHERE i.quantity_on_hand <= i.low_stock_threshold
      ORDER BY i.quantity_on_hand, p.name
      LIMIT 5
    `),
    pool.query(`
      SELECT reference, customer_name AS "customerName", total_kobo AS "totalKobo",
             payment_status AS "paymentStatus", fulfilment_status AS "fulfilmentStatus", created_at AS "createdAt"
      FROM orders
      WHERE payment_status NOT IN ('failed', 'abandoned')
      ORDER BY created_at DESC
      LIMIT 5
    `),
    pool.query<{ newThisWeek: number }>(`
      SELECT COUNT(*)::int AS "newThisWeek" FROM newsletter_subscribers
      WHERE unsubscribed_at IS NULL AND created_at > now() - interval '7 days'
    `),
  ]);

  return {
    today: today.rows[0],
    days: days.rows,
    attention: attention.rows[0],
    lowStock: lowStock.rows,
    latestOrders: latest.rows,
    newsletter: newsletter.rows[0],
  };
}

// ---------- Team ----------

type Db = Pick<PoolClient, 'query'>;

export type StaffMember = {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  createdAt: string;
};

export async function findStaff() {
  const { rows } = await pool.query<StaffMember>(`
    SELECT id, email, first_name AS "firstName", last_name AS "lastName", role, created_at AS "createdAt"
    FROM users
    WHERE role <> 'customer'
    ORDER BY CASE role WHEN 'owner' THEN 0 WHEN 'manager' THEN 1 ELSE 2 END, created_at
  `);
  return rows;
}

export async function findOpenInvites() {
  const { rows } = await pool.query(`
    SELECT id, email, role, expires_at AS "expiresAt", created_at AS "createdAt"
    FROM staff_invites
    WHERE accepted_at IS NULL AND revoked_at IS NULL AND expires_at > now()
    ORDER BY created_at DESC
  `);
  return rows;
}

export async function findUserForStaff(db: Db, where: { id?: number; email?: string }) {
  const { rows } = await db.query<{ id: number; email: string; firstName: string; role: string; verified: boolean }>(
    `SELECT id, email, first_name AS "firstName", role, email_verified_at IS NOT NULL AS verified
     FROM users WHERE ${where.id !== undefined ? 'id = $1' : 'email = $1'}`,
    [where.id ?? where.email],
  );
  return rows[0] ?? null;
}

export async function setUserRole(db: Db, userId: number, role: string) {
  await db.query('UPDATE users SET role = $2, updated_at = now() WHERE id = $1', [userId, role]);
}

// Locks every owner row until the transaction ends, so two people can't each remove
// "the other" owner at the same moment and leave the shop with none
export async function countOwnersLocked(db: Db) {
  const { rows } = await db.query<{ id: number }>(`SELECT id FROM users WHERE role = 'owner' FOR UPDATE`);
  return rows.length;
}

export async function createInvite(db: Db, invite: { email: string; role: string; tokenHash: string; invitedBy: number }) {
  // A new invite replaces any open one for the same email
  await db.query(
    `UPDATE staff_invites SET revoked_at = now() WHERE email = $1 AND accepted_at IS NULL AND revoked_at IS NULL`,
    [invite.email],
  );
  const { rows } = await db.query<{ id: number }>(
    `INSERT INTO staff_invites (email, role, token_hash, invited_by, expires_at)
     VALUES ($1, $2, $3, $4, now() + interval '7 days') RETURNING id`,
    [invite.email, invite.role, invite.tokenHash, invite.invitedBy],
  );
  return rows[0].id;
}

export async function revokeInvite(id: number) {
  const { rowCount } = await pool.query(
    `UPDATE staff_invites SET revoked_at = now() WHERE id = $1 AND accepted_at IS NULL AND revoked_at IS NULL`,
    [id],
  );
  return (rowCount ?? 0) > 0;
}

export async function findOpenInviteByHash(db: Db, tokenHash: string) {
  const { rows } = await db.query<{ id: number; email: string; role: string }>(
    `SELECT id, email, role FROM staff_invites
     WHERE token_hash = $1 AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at > now()
     FOR UPDATE`,
    [tokenHash],
  );
  return rows[0] ?? null;
}

export async function markInviteAccepted(db: Db, id: number) {
  await db.query('UPDATE staff_invites SET accepted_at = now() WHERE id = $1', [id]);
}