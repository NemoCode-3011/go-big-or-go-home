import { pool } from '../database/db';
import type { SessionUser } from './user.model';

export async function insertSession(input: {
  tokenHash: string;
  userId: number;
  expiresAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
}) {
  await pool.query(
    `INSERT INTO sessions (token_hash, user_id, expires_at, ip_address, user_agent) VALUES ($1, $2, $3, $4, $5)`,
    [input.tokenHash, input.userId, input.expiresAt, input.ipAddress, input.userAgent],
  );
}

export async function findSessionUser(tokenHash: string) {
  const { rows } = await pool.query<SessionUser & { sessionId: number; needsRefresh: boolean }>(
    `
    SELECT
      s.id AS "sessionId",
      (s.expires_at < now() + interval '29 days') AS "needsRefresh",
      u.id, u.email,
      u.first_name AS "firstName",
      u.last_name AS "lastName",
      u.phone,
      u.role,
      (u.email_verified_at IS NOT NULL) AS "emailVerified"
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = $1 AND s.expires_at > now() AND u.status = 'active'
    `,
    [tokenHash],
  );
  return rows[0] ?? null;
}

export async function extendSession(sessionId: number, expiresAt: Date) {
  await pool.query(`UPDATE sessions SET expires_at = $2, last_seen_at = now() WHERE id = $1`, [sessionId, expiresAt]);
}

export async function deleteSessionByHash(tokenHash: string) {
  await pool.query(`DELETE FROM sessions WHERE token_hash = $1`, [tokenHash]);
}

// Logs the user out everywhere (used after a password reset)
export async function deleteUserSessions(userId: number) {
  await pool.query(`DELETE FROM sessions WHERE user_id = $1`, [userId]);
}

// Signs out every other device but keeps the current one
export async function deleteOtherSessions(userId: number, keepSessionId: number) {
  await pool.query(`DELETE FROM sessions WHERE user_id = $1 AND id <> $2`, [userId, keepSessionId]);
}