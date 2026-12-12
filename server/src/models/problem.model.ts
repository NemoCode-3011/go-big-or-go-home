import type { PoolClient } from "pg";
import { pool } from "../database/db";

export const PROBLEM_REASONS = [
  "not_arrived",
  "missing_item",
  "damaged",
  "wrong_item",
  "payment",
  "refund",
  "other",
] as const;
export type ProblemReason = (typeof PROBLEM_REASONS)[number];

const MESSAGES = `
  COALESCE((
       SELECT json_agg(json_build_object(
      'id', m.id, 'author', m.author, 'body', m.body, 'createdAt', m.created_at, 'images', m.image_urls,
      'staffName', CASE WHEN m.author = 'staff' THEN u.first_name END
    ) ORDER BY m.created_at)
    FROM order_problem_messages m LEFT JOIN users u ON u.id = m.staff_user_id
    WHERE m.problem_id = pr.id
  ), '[]') AS messages`;

// The user side
export async function findProblemsForOrder(orderId: number) {
  const { rows } = await pool.query(
    `SELECT pr.id, pr.reason, pr.status, pr.created_at AS "createdAt", pr.customer_seen_at AS "seenAt", ${MESSAGES}
     FROM order_problems pr WHERE pr.order_id = $1 ORDER BY pr.created_at DESC`,
    [orderId],
  );
  return rows;
}

// Returns null if the order already has an open conversation
export async function openProblem(
  db: PoolClient,
  orderId: number,
  reason: ProblemReason,
  body: string,
  images: string[],
) {
  const { rows } = await db.query<{ id: number }>(
    `INSERT INTO order_problems (order_id, reason) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING id`,
    [orderId, reason],
  );
  if (!rows[0]) return null;
  await db.query(
    `INSERT INTO order_problem_messages (problem_id, author, body, image_urls) VALUES ($1, 'customer', $2, $3)`,
    [rows[0].id, body, images],
  );
  return rows[0].id;
}

// A customer reply reopens a resolved conversation, unless another one is already open
export async function addCustomerMessage(
  db: PoolClient,
  orderId: number,
  problemId: number,
  body: string,
  images: string[],
) {
  const { rows } = await db.query<{ status: string }>(
    `SELECT status FROM order_problems WHERE id = $1 AND order_id = $2 FOR UPDATE`,
    [problemId, orderId],
  );
  if (!rows[0]) return "not_found" as const;
  if (rows[0].status === "resolved") {
    const reopened = await db.query(
      `
      UPDATE order_problems SET status = 'open', resolved_at = NULL, resolved_by = NULL, updated_at = now()
      WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM order_problems WHERE order_id = $2 AND status = 'open')
      `,
      [problemId, orderId],
    );
    if (!reopened.rowCount) return "other_open" as const;
  } else {
    await db.query(
      `UPDATE order_problems SET updated_at = now() WHERE id = $1`,
      [problemId],
    );
  }
  await db.query(
    `INSERT INTO order_problem_messages (problem_id, author, body, image_urls) VALUES ($1, 'customer', $2, $3)`,
    [problemId, body, images],
  );
  return "ok" as const;
}

// ---------- Admin side ----------

export async function findProblems(status: "open" | "resolved") {
  const { rows } = await pool.query(
    `
    SELECT pr.id, pr.reason, pr.status, pr.created_at AS "createdAt", pr.updated_at AS "updatedAt",
           o.reference AS "orderReference", o.customer_name AS "customerName",
           (SELECT COUNT(*)::int FROM order_problem_messages WHERE problem_id = pr.id) AS "messageCount",
           -- Waiting on us if the customer spoke last
           (SELECT author FROM order_problem_messages WHERE problem_id = pr.id ORDER BY created_at DESC LIMIT 1) = 'customer' AS "needsReply"
    FROM order_problems pr
    JOIN orders o ON o.id = pr.order_id
    WHERE pr.status = $1
    ORDER BY pr.updated_at ${status === "open" ? "ASC" : "DESC"}
    LIMIT 200
    `,
    [status],
  );
  return rows;
}

export async function findProblem(id: number) {
  const { rows } = await pool.query(
    `
    SELECT pr.id, pr.reason, pr.status, pr.created_at AS "createdAt", pr.resolved_at AS "resolvedAt",
           o.reference AS "orderReference", o.customer_name AS "customerName", o.email,
           ${MESSAGES}
    FROM order_problems pr JOIN orders o ON o.id = pr.order_id
    WHERE pr.id = $1
    `,
    [id],
  );
  return rows[0] ?? null;
}

export async function addStaffMessage(
  problemId: number,
  staffUserId: number,
  body: string,
) {
  const { rowCount } = await pool.query(
    `
    INSERT INTO order_problem_messages (problem_id, author, staff_user_id, body)
    SELECT id, 'staff', $2, $3 FROM order_problems WHERE id = $1
    `,
    [problemId, staffUserId, body],
  );
  if (rowCount)
    await pool.query(
      `UPDATE order_problems SET updated_at = now() WHERE id = $1`,
      [problemId],
    );
  return Boolean(rowCount);
}

export async function resolveProblem(problemId: number, staffUserId: number) {
  const { rowCount } = await pool.query(
    `UPDATE order_problems SET status = 'resolved', resolved_by = $2, resolved_at = now(), updated_at = now() WHERE id = $1 AND status = 'open'`,
    [problemId, staffUserId],
  );
  return Boolean(rowCount);
}

// The customer has read it: clears their "new reply" badge
export async function markProblemSeen(orderId: number, problemId: number) {
  await pool.query(`UPDATE order_problems SET customer_seen_at = now() WHERE id = $1 AND order_id = $2`, [problemId, orderId]);
}

// Staff replies the customer hasn't read yet, across all their orders
export async function countUnreadReplies(userId: number, email: string, emailVerified: boolean) {
  const { rows } = await pool.query<{ count: number }>(
    `
    SELECT COUNT(*)::int AS count
    FROM order_problem_messages m
    JOIN order_problems pr ON pr.id = m.problem_id
    JOIN orders o ON o.id = pr.order_id
    WHERE m.author = 'staff' AND m.created_at > pr.customer_seen_at
      AND (o.user_id = $1 OR ($3 AND o.email = $2))
    `,
    [userId, email, emailVerified],
  );
  return rows[0].count;
}

// The numbers on the admin sidebar
export async function findAdminBadges() {
  const { rows } = await pool.query<{ toShip: number; problems: number; paymentIssues: number; returns: number; reviews: number }>(`
    SELECT
      (SELECT COUNT(*) FROM orders WHERE payment_status = 'successful' AND fulfilment_status = 'processing')::int AS "toShip",
      (SELECT COUNT(*) FROM order_problems pr WHERE pr.status = 'open'
         AND (SELECT author FROM order_problem_messages WHERE problem_id = pr.id ORDER BY created_at DESC LIMIT 1) = 'customer')::int AS problems,
      (SELECT COUNT(*) FROM payment_discrepancies WHERE status = 'open')::int AS "paymentIssues",
      (SELECT COUNT(*) FROM returns WHERE status = 'requested')::int AS returns,
      (SELECT COUNT(*) FROM reviews WHERE status = 'pending')::int AS reviews
  `);
  return rows[0];
}
