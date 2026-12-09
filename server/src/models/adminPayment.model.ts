import { pool } from '../database/db';

export async function findPaymentIssues(status: 'open' | 'resolved') {
  const { rows } = await pool.query(
    `
    SELECT d.id, d.type, d.details, d.status, d.resolution_note AS "resolutionNote",
           u.first_name || ' ' || u.last_name AS "resolvedBy", d.resolved_at AS "resolvedAt", d.created_at AS "createdAt",
           o.reference AS "orderReference", o.customer_name AS "customerName", o.currency, o.total AS "orderTotal",
           p.amount AS "paidAmount", p.currency AS "paidCurrency"
    FROM payment_discrepancies d
    JOIN orders o ON o.id = d.order_id
    LEFT JOIN payments p ON p.id = d.payment_id
    LEFT JOIN users u ON u.id = d.resolved_by
    WHERE d.status = $1
    ORDER BY d.created_at ${status === 'open' ? 'ASC' : 'DESC'} -- oldest problems first while they're open
    LIMIT 200
    `,
    [status],
  );
  return rows;
}

export async function resolvePaymentIssue(id: number, note: string, userId: number) {
  const { rowCount } = await pool.query(
    `
    UPDATE payment_discrepancies SET status = 'resolved', resolution_note = $2, resolved_by = $3, resolved_at = now()
    WHERE id = $1 AND status = 'open'
    `,
    [id, note, userId],
  );
  return Boolean(rowCount);
}

// Orders cancelled after payment that still have money to give back
export async function findRefundsNeeded() {
  const { rows } = await pool.query(`
    SELECT o.reference AS "orderReference", o.customer_name AS "customerName", o.cancelled_at AS "cancelledAt",
           p.currency, p.amount AS paid,
           COALESCE((SELECT SUM(r.amount) FROM refunds r WHERE r.payment_id = p.id AND r.status <> 'failed'), 0)::bigint AS refunded
    FROM orders o
    JOIN payments p ON p.order_id = o.id AND p.status = 'successful'
    WHERE o.fulfilment_status = 'cancelled' AND o.payment_status = 'successful'
    ORDER BY o.cancelled_at ASC
  `);
  return rows.filter((r) => Number(r.refunded) < Number(r.paid));
}