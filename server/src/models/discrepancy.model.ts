import type { PoolClient } from 'pg';

export type DiscrepancyType = 'amount_mismatch' | 'currency_mismatch' | 'stock_unavailable' | 'paid_after_failure' | 'discount_over_limit';

// Takes a transaction client so it can be part of a bigger transaction
export async function recordDiscrepancy(
  client: PoolClient,
  d: { orderId: number; paymentId: number | null; type: DiscrepancyType; details: Record<string, unknown> },
) {
  await client.query(
    `
    INSERT INTO payment_discrepancies (order_id, payment_id, type, details)
    VALUES ($1, $2, $3, $4)
    ON CONFLICT (payment_id, type) DO NOTHING
    `,
    [d.orderId, d.paymentId, d.type, JSON.stringify(d.details)],
  );
}