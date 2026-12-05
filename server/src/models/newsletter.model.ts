import { pool } from '../database/db';

// Signing up twice is fine: it just makes sure you're subscribed (and re-subscribes you
// if you'd left), so the same request can be repeated safely.
export async function subscribe(email: string) {
  await pool.query(
    `INSERT INTO newsletter_subscribers (email) VALUES ($1)
     ON CONFLICT (email) DO UPDATE SET unsubscribed_at = NULL`,
    [email],
  );
}