import { pool, withTransaction } from '../database/db';
import { logAdminAction } from './audit.model';
import type { ReviewInput } from '../validators/review.validator';

export class ReviewError extends Error {
  constructor(public code: 'NOT_FOUND' | 'NOT_DELIVERED' | 'ALREADY_REVIEWED', message: string) {
    super(message);
  }
}

// Which review group a product belongs to. Games share one group across platforms
// (the RAWG id before the colon, e.g. "1234:ps5"); everything else is its own group.
// The prefixes keep a RAWG id from ever matching a product id.
const GROUP_OF = (p: string) =>
  `CASE WHEN ${p}.source = 'rawg' THEN 'rawg:' || split_part(${p}.external_id, ':', 1) ELSE 'product:' || ${p}.id END`;

async function groupOf(productId: number): Promise<string | null> {
  const { rows } = await pool.query<{ groupKey: string }>(
    `SELECT ${GROUP_OF('p')} AS "groupKey" FROM products p WHERE p.id = $1 AND p.status = 'published'`,
    [productId],
  );
  return rows[0]?.groupKey ?? null;
}

// Has this customer received something in the group? Orders count when they're on the account,
// or placed as a guest with the same email once that email has been verified.
async function hasReceived(userId: number, groupKey: string) {
  const { rows } = await pool.query(
    `SELECT 1
     FROM users u
     JOIN orders o ON o.user_id = u.id OR (u.email_verified_at IS NOT NULL AND lower(o.email) = lower(u.email))
     JOIN order_items oi ON oi.order_id = o.id
     JOIN products bp ON bp.id = oi.product_id
     WHERE u.id = $1 AND o.fulfilment_status = 'delivered' AND ${GROUP_OF('bp')} = $2
     LIMIT 1`,
    [userId, groupKey],
  );
  return rows.length > 0;
}

// What the product page needs to know: can they write one, and have they already?
export async function reviewEligibility(userId: number, productId: number) {
  const groupKey = await groupOf(productId);
  if (!groupKey) return { canReview: false, reason: 'NOT_FOUND' as const, existing: null };

  const { rows } = await pool.query<{ status: string }>(
    `SELECT status FROM reviews WHERE user_id = $1 AND group_key = $2`,
    [userId, groupKey],
  );
  const existing = rows[0] ?? null;
  // A rejected review can be rewritten; anything else is final
  if (existing && existing.status !== 'rejected') return { canReview: false, reason: 'ALREADY_REVIEWED' as const, existing };
  if (!(await hasReceived(userId, groupKey))) return { canReview: false, reason: 'NOT_DELIVERED' as const, existing };
  return { canReview: true, reason: null, existing };
}

export async function createReview(userId: number, input: ReviewInput) {
  const groupKey = await groupOf(input.productId);
  if (!groupKey) throw new ReviewError('NOT_FOUND', "That product isn't on sale.");
  if (!(await hasReceived(userId, groupKey))) {
    throw new ReviewError('NOT_DELIVERED', 'You can review a product once your order for it has been delivered.');
  }

  // The unique (user, group) rule makes a second review impossible, even from two tabs at once.
  // The one exception: a rejected review can be rewritten, and goes back in the queue.
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO reviews (user_id, product_id, group_key, rating, title, body)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (user_id, group_key) DO UPDATE
       SET product_id = EXCLUDED.product_id, rating = EXCLUDED.rating, title = EXCLUDED.title, body = EXCLUDED.body,
           status = 'pending', moderated_by = NULL, moderated_at = NULL, created_at = now()
       WHERE reviews.status = 'rejected'
     RETURNING id`,
    [userId, input.productId, groupKey, input.rating, input.title, input.body],
  );
  if (!rows[0]) throw new ReviewError('ALREADY_REVIEWED', "You've already reviewed this product.");
  return rows[0].id;
}

const PAGE_SIZE = 10;

// Approved reviews for a product page, with the real average and how the stars split
export async function findProductReviews(productId: number, page: number) {
  const groupKey = await groupOf(productId);
  if (!groupKey) return null;

  const [summary, list] = await Promise.all([
    pool.query<{ average: number | null; count: number; stars: number[] }>(
      `SELECT ROUND(AVG(rating), 1)::float AS average,
              COUNT(*)::int AS count,
              ARRAY[COUNT(*) FILTER (WHERE rating = 5), COUNT(*) FILTER (WHERE rating = 4),
                    COUNT(*) FILTER (WHERE rating = 3), COUNT(*) FILTER (WHERE rating = 2),
                    COUNT(*) FILTER (WHERE rating = 1)]::int[] AS stars
       FROM reviews WHERE group_key = $1 AND status = 'approved'`,
      [groupKey],
    ),
    pool.query(
      `SELECT r.id, r.rating, r.title, r.body, r.created_at AS "createdAt",
              u.first_name || ' ' || left(u.last_name, 1) || '.' AS author
       FROM reviews r JOIN users u ON u.id = r.user_id
       WHERE r.group_key = $1 AND r.status = 'approved'
       ORDER BY r.created_at DESC, r.id DESC
       LIMIT $2 OFFSET $3`,
      [groupKey, PAGE_SIZE, (page - 1) * PAGE_SIZE],
    ),
  ]);
  const s = summary.rows[0];
  return {
    // stars[0] is how many 5-star reviews, down to stars[4] for 1-star
    summary: { average: s.average, count: s.count, stars: s.stars },
    reviews: list.rows,
    pageSize: PAGE_SIZE,
  };
}

// ---------- Staff ----------

export async function listReviewsForStaff(status: 'pending' | 'approved' | 'rejected') {
  const { rows } = await pool.query(
    `SELECT r.id, r.rating, r.title, r.body, r.status, r.created_at AS "createdAt",
            p.name AS "productName", p.slug AS "productSlug",
            u.first_name || ' ' || u.last_name AS author, u.email
     FROM reviews r
     JOIN products p ON p.id = r.product_id
     JOIN users u ON u.id = r.user_id
     WHERE r.status = $1
     ORDER BY r.created_at ${status === 'pending' ? 'ASC' : 'DESC'}  -- oldest waiting first
     LIMIT 100`,
    [status],
  );
  return rows;
}

// Approve or reject, and record who did it. Returns false if the review doesn't exist.
export async function moderateReview(id: number, decision: 'approved' | 'rejected', actorId: number) {
  return withTransaction(async (db) => {
    const { rowCount } = await db.query(
      `UPDATE reviews SET status = $2, moderated_by = $3, moderated_at = now() WHERE id = $1`,
      [id, decision, actorId],
    );
    if (!rowCount) return false;
    await logAdminAction({ userId: actorId, action: `review.${decision}`, entityType: 'review', entityId: id }, db);
    return true;
  });
}
