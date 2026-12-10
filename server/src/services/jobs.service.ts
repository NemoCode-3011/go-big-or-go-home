import { pool } from '../database/db';
import { failPayment, getOrderSummary, markConfirmationSent } from '../models/order.model';
import { confirmPayment } from './checkout.service';
import { sendOrderConfirmationEmail } from './email.service';

const LOCK_ID = 4242; // any fixed number; it identifies "the jobs lock"

// Runs every background job once. Safe to call at any time.
export async function runJobs() {
  const client = await pool.connect();
  try {
    const { rows } = await client.query<{ locked: boolean }>('SELECT pg_try_advisory_lock($1) AS locked', [LOCK_ID]);
    if (!rows[0].locked) return { skipped: true };

    try {
      return {
        skipped: false,
        payments: await reconcilePendingPayments(),
        reservationsReleased: await releaseExpiredReservations(),
        emailsSent: await retryConfirmationEmails(),
      };
    } finally {
      await client.query('SELECT pg_advisory_unlock($1)', [LOCK_ID]);
    }
  } finally {
    client.release();
  }
}

// 1. Payments still pending after 30 minutes (when their stock hold ends): ask Paystack
async function reconcilePendingPayments() {
  const { rows } = await pool.query<{ reference: string }>(
    `
    SELECT reference FROM payments
    WHERE status = 'pending' AND created_at < now() - interval '30 minutes'
    ORDER BY created_at
    LIMIT 50
    `,
  );
  const results: Record<string, number> = {};
  for (const { reference } of rows) {
    const status = await confirmPayment(reference);
    results[status] = (results[status] ?? 0) + 1;
  }

  // Two hours is old enough to know a checkout has been abandoned, even if its Paystack
  // answer is not terminal. Release the claim and stock instead of blocking the code forever.
  const { rows: staleClaims } = await pool.query<{ reference: string }>(
    `
    SELECT reference FROM payments
    WHERE status = 'pending' AND created_at < now() - interval '2 hours'
    `,
  );
  for (const { reference } of staleClaims) {
    const status = await confirmPayment(reference);
    if (status === 'pending') {
      await failPayment(reference, 'abandoned', 'No confirmation after 2 hours');
    }
  }

  // Still no answer after a full day: give up and record it as abandoned
  const { rows: stale } = await pool.query<{ reference: string }>(
    `SELECT reference FROM payments WHERE status = 'pending' AND created_at < now() - interval '24 hours'`,
  );
  for (const { reference } of stale) {
    await failPayment(reference, 'abandoned', 'No confirmation after 24 hours');
  }
  return { checked: rows.length, ...results, abandonedAfter24h: stale.length };
}

// 2. Give back stock whose 30-minute hold has ended
async function releaseExpiredReservations() {
  const { rowCount } = await pool.query(
    `UPDATE stock_reservations SET status = 'released' WHERE status = 'active' AND expires_at < now()`,
  );
  return rowCount ?? 0;
}

// 3. Paid orders whose confirmation email never went out
async function retryConfirmationEmails() {
  const { rows } = await pool.query<{ reference: string }>(
    `
    SELECT reference FROM orders
    WHERE payment_status = 'successful' AND confirmation_email_sent_at IS NULL
      AND paid_at < now() - interval '2 minutes'
    LIMIT 20
    `,
  );
  let sent = 0;
  for (const { reference } of rows) {
    const order = await getOrderSummary(reference);
    if (!order) continue;
    try {
      await sendOrderConfirmationEmail(order);
      await markConfirmationSent(order.id);
      sent++;
    } catch (err) {
      console.error(`Email retry failed for ${reference}:`, err);
    }
  }
  return sent;
}