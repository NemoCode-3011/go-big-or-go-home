import { pool } from '../database/db';

export const SUBSCRIBER_FILTERS = ['subscribed', 'unsubscribed'] as const;
export type SubscriberFilter = (typeof SUBSCRIBER_FILTERS)[number];

export async function findSubscribers(opts: { filter: SubscriberFilter; q: string; page: number; pageSize: number }) {
  const { rows } = await pool.query(
    `
    SELECT id, email, created_at AS "subscribedAt", unsubscribed_at AS "unsubscribedAt",
           COUNT(*) OVER ()::int AS "totalCount"
    FROM newsletter_subscribers
    WHERE (unsubscribed_at IS NULL) = $1
      AND ($2 = '' OR email ILIKE '%' || $2 || '%')
    ORDER BY created_at DESC
    LIMIT $3 OFFSET $4
    `,
    [opts.filter === 'subscribed', opts.q, opts.pageSize, (opts.page - 1) * opts.pageSize],
  );
  const total = rows[0]?.totalCount ?? 0;
  return { subscribers: rows.map(({ totalCount, ...row }) => row), total };
}

export async function findSubscriberCounts() {
  const { rows } = await pool.query<{ subscribed: number; unsubscribed: number; newThisWeek: number }>(`
    SELECT COUNT(*) FILTER (WHERE unsubscribed_at IS NULL)::int AS subscribed,
           COUNT(*) FILTER (WHERE unsubscribed_at IS NOT NULL)::int AS unsubscribed,
           COUNT(*) FILTER (WHERE unsubscribed_at IS NULL AND created_at > now() - interval '7 days')::int AS "newThisWeek"
    FROM newsletter_subscribers
  `);
  return rows[0];
}

export async function findSubscribedEmails() {
  const { rows } = await pool.query<{ email: string; subscribedAt: Date }>(
    `SELECT email, created_at AS "subscribedAt" FROM newsletter_subscribers WHERE unsubscribed_at IS NULL ORDER BY created_at`,
  );
  return rows;
}

export async function unsubscribe(id: number) {
  const { rowCount } = await pool.query(
    `UPDATE newsletter_subscribers SET unsubscribed_at = now() WHERE id = $1 AND unsubscribed_at IS NULL`,
    [id],
  );
  return Boolean(rowCount);
}

// For "forget me" requests: the address is gone completely
export async function deleteSubscriber(id: number) {
  const { rowCount } = await pool.query(`DELETE FROM newsletter_subscribers WHERE id = $1`, [id]);
  return Boolean(rowCount);
}