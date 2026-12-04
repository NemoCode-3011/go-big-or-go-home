import { pool } from "../database/db";
import { hashToken, newToken } from "../utils/tokens";

export type TokenPurpose = "email_verification" | "password_reset";

// Creates a single-use token and returns the plain value (to put in the email link)
export async function createAuthToken(
  userId: number,
  purpose: TokenPurpose,
  minutesValid: number,
): Promise<string> {
  const token = newToken();
  await pool.query(
    `
    INSERT INTO auth_tokens (user_id, purpose, token_hash, expires_at)
    VALUES ($1, $2, $3, now() + make_interval(mins => $4))
    `,
    [userId, purpose, hashToken(token), minutesValid],
  );
  return token;
}

// Marks a token used and returns its user id, or null if it's wrong, used or expired.
// Doing the check and the update in ONE statement means two clicks can't both succeed.
export async function consumeAuthToken(
  token: string,
  purpose: TokenPurpose,
): Promise<number | null> {
  const { rows } = await pool.query<{ userId: number }>(
    `
    UPDATE auth_tokens SET used_at = now()
    WHERE token_hash = $1 AND purpose = $2 AND used_at IS NULL AND expires_at > now()
    RETURNING user_id AS "userId"
    `,
    [hashToken(token), purpose],
  );
  return rows[0]?.userId ?? null;
}

// Checks a token WITHOUT using it up (so a rejected attempt doesn't burn the link)
export async function findValidAuthToken(
  token: string,
  purpose: TokenPurpose,
): Promise<number | null> {
  const { rows } = await pool.query<{ userId: number }>(
    `
    SELECT user_id AS "userId" FROM auth_tokens
    WHERE token_hash = $1 AND purpose = $2 AND used_at IS NULL AND expires_at > now()
    `,
    [hashToken(token), purpose],
  );
  return rows[0]?.userId ?? null;
}
