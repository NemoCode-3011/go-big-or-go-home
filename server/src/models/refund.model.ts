import type { PoolClient } from 'pg';
import { pool, withTransaction } from '../database/db';

export type RefundStatus = 'pending' | 'processing' | 'processed' | 'failed' | 'needs-attention';

// Paystack's words → mine. Anything new or unexpected counts as still in progress.
export const toRefundStatus = (s: string): RefundStatus =>
  (['pending', 'processing', 'processed', 'failed', 'needs-attention'] as const).includes(s as RefundStatus) ? (s as RefundStatus) : 'processing';

// Locks the order's successful payment. Done on its own, so the next query sees
// any refund another request committed while we were waiting for the lock.
export async function lockPaidPayment(db: PoolClient, orderReference: string) {
  const { rows } = await db.query<{ orderId: number; paymentId: number; paymentReference: string; amount: number; currency: string }>(
    `
    SELECT o.id AS "orderId", p.id AS "paymentId", p.reference AS "paymentReference", p.amount, p.currency
    FROM orders o
    JOIN payments p ON p.order_id = o.id AND p.status IN ('successful', 'refunded')
    WHERE o.reference = $1
    ORDER BY p.id DESC
    LIMIT 1
    FOR UPDATE OF p
    `,
    [orderReference],
  );
  return rows[0] ?? null;
}

// Everything except failed refunds counts, even ones still pending
export async function refundedSoFar(db: Pick<PoolClient, 'query'>, paymentId: number) {
  const { rows } = await db.query<{ total: number }>(
    `SELECT COALESCE(SUM(amount), 0)::bigint AS total FROM refunds WHERE payment_id = $1 AND status <> 'failed'`,
    [paymentId],
  );
  return Number(rows[0].total);
}

export async function insertRefund(
  db: PoolClient,
  r: { orderId: number; paymentId: number; returnId?: number; reference: string; amount: number; currency: string; reason: string; requestedBy: number },
) {
  await db.query(
    `
    INSERT INTO refunds (order_id, payment_id, return_id, reference, amount, currency, reason, requested_by)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    `,
    [r.orderId, r.paymentId, r.returnId ?? null, r.reference, r.amount, r.currency, r.reason, r.requestedBy],
  );
}

export async function refundExists(reference: string) {
  const { rowCount } = await pool.query(`SELECT 1 FROM refunds WHERE reference = $1`, [reference]);
  return Boolean(rowCount);
}

// Records a refund's status. Once the processed refunds add up to the whole payment,
// the payment and the order become 'refunded'.
export async function setRefundStatus(reference: string, status: RefundStatus, error: string | null) {
  await withTransaction(async (db) => {
    const { rows } = await db.query<{ paymentId: number; orderId: number }>(
      `
      UPDATE refunds SET status = $2, last_error = $3, updated_at = now(),
             processed_at = CASE WHEN $2 = 'processed' THEN COALESCE(processed_at, now()) ELSE processed_at END
      WHERE reference = $1
      RETURNING payment_id AS "paymentId", order_id AS "orderId"
      `,
      [reference, status, error],
    );
    if (!rows[0] || status !== 'processed') return;

    const { rows: totals } = await db.query<{ amount: number; done: number }>(
      `
      SELECT p.amount, (SELECT COALESCE(SUM(amount), 0)::bigint FROM refunds WHERE payment_id = p.id AND status = 'processed') AS done
      FROM payments p WHERE p.id = $1
      FOR UPDATE
      `,
      [rows[0].paymentId],
    );
    if (totals[0] && Number(totals[0].done) >= Number(totals[0].amount)) {
      await db.query(`UPDATE payments SET status = 'refunded', updated_at = now() WHERE id = $1`, [rows[0].paymentId]);
      await db.query(`UPDATE orders SET payment_status = 'refunded', updated_at = now() WHERE id = $1`, [rows[0].orderId]);
    }
  });
}

const REFUND_COLUMNS = `
  r.reference, o.reference AS "orderReference", o.customer_name AS "customerName",
  r.amount, r.currency, r.status, r.reason, r.last_error AS "lastError",
  u.first_name || ' ' || u.last_name AS "requestedBy", r.created_at AS "createdAt", r.processed_at AS "processedAt"`;

export async function findRecentRefunds() {
  const { rows } = await pool.query(`
    SELECT ${REFUND_COLUMNS}
    FROM refunds r JOIN orders o ON o.id = r.order_id LEFT JOIN users u ON u.id = r.requested_by
    ORDER BY r.created_at DESC LIMIT 100
  `);
  return rows;
}

// The order page's refund box: what was paid, what's been refunded, and each refund
export async function findOrderRefunds(orderReference: string) {
  const { rows: pay } = await pool.query<{ paymentId: number; amount: number; currency: string }>(
    `
    SELECT p.id AS "paymentId", p.amount, p.currency
    FROM orders o JOIN payments p ON p.order_id = o.id AND p.status IN ('successful', 'refunded')
    WHERE o.reference = $1 ORDER BY p.id DESC LIMIT 1
    `,
    [orderReference],
  );
  if (!pay[0]) return null;

  const { rows: refunds } = await pool.query(
    `
    SELECT ${REFUND_COLUMNS}
    FROM refunds r JOIN orders o ON o.id = r.order_id LEFT JOIN users u ON u.id = r.requested_by
    WHERE r.payment_id = $1 ORDER BY r.created_at DESC
    `,
    [pay[0].paymentId],
  );
  const refunded = await refundedSoFar(pool, pay[0].paymentId);
  return { paid: Number(pay[0].amount), refunded, currency: pay[0].currency, refunds };
}

export async function findRefundForSync(reference: string) {
  const { rows } = await pool.query<{ providerRefundId: number | null; createdAt: Date }>(
    `SELECT provider_refund_id AS "providerRefundId", created_at AS "createdAt" FROM refunds WHERE reference = $1`,
    [reference],
  );
  return rows[0] ?? null;
}

export async function saveProviderRefundId(reference: string, providerRefundId: number) {
  await pool.query(`UPDATE refunds SET provider_refund_id = $2 WHERE reference = $1`, [reference, providerRefundId]);
}