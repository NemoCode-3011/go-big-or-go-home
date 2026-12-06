import { pool } from "../database/db";
import type { PoolClient } from "pg";


export type Role = "customer" | "owner" | "manager" | "support";

export type SessionUser = {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: Role;
  emailVerified: boolean;
};
const USER_COLUMNS = `
  id, email,
  first_name AS "firstName",
  last_name AS "lastName",
  phone,
  role,
  (email_verified_at IS NOT NULL) AS "emailVerified"
`;

export async function findUserByEmail(email: string) {
  const { rows } = await pool.query<SessionUser & { status: string }>(
    `SELECT ${USER_COLUMNS}, status FROM users WHERE email = $1`,
    [email],
  );
  return rows[0] ?? null;
}

export async function findUserForLogin(email: string) {
  const { rows } = await pool.query<
    SessionUser & { status: string; passwordHash: string }
  >(
    `SELECT ${USER_COLUMNS}, status, password_hash AS "passwordHash" FROM users WHERE email = $1`,
    [email],
  );
  return rows[0] ?? null;
}

export async function findUserById(id: number) {
  const { rows } = await pool.query<SessionUser>(
    `SELECT ${USER_COLUMNS} FROM users WHERE id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function createUser(input: {
  firstName: string;
  lastName: string;
  email: string;
  passwordHash: string;
}) {
  const { rows } = await pool.query<SessionUser>(
    `
    INSERT INTO users (first_name, last_name, email, password_hash)
    VALUES ($1, $2, $3, $4)
    RETURNING ${USER_COLUMNS}
    `,
    [input.firstName, input.lastName, input.email, input.passwordHash],
  );
  return rows[0];
}

export async function markEmailVerified(userId: number) {
  await pool.query(
    `UPDATE users SET email_verified_at = COALESCE(email_verified_at, now()), updated_at = now() WHERE id = $1`,
    [userId],
  );
}

export async function updatePassword(userId: number, passwordHash: string) {
  await pool.query(
    `UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1`,
    [userId, passwordHash],
  );
}

export async function findPasswordHash(userId: number): Promise<string | null> {
  const { rows } = await pool.query<{ passwordHash: string }>(
    `SELECT password_hash AS "passwordHash" FROM users WHERE id = $1`,
    [userId],
  );
  return rows[0]?.passwordHash ?? null;
}

export async function updateProfile(
  userId: number,
  input: { firstName: string; lastName: string; phone: string | null },
) {
  const { rows } = await pool.query<SessionUser>(
    `
    UPDATE users SET first_name = $2, last_name = $3, phone = $4, updated_at = now()
    WHERE id = $1
    RETURNING ${USER_COLUMNS}
    `,
    [userId, input.firstName, input.lastName, input.phone],
  );
  return rows[0];
}

// ON DELETE CASCADE removes their sessions, tokens, addresses and saved cart too
export async function deleteUser(userId: number) {
  await pool.query(`DELETE FROM users WHERE id = $1`, [userId]);
}

// Used by staff invites. Opening the emailed link proves they own the address,
// so the account starts verified and already has its role.
export async function createVerifiedUser(
  db: PoolClient,
  input: { firstName: string; lastName: string; email: string; passwordHash: string; role: Role },
) {
  const { rows } = await db.query<SessionUser>(
    `
    INSERT INTO users (first_name, last_name, email, password_hash, role, email_verified_at)
    VALUES ($1, $2, $3, $4, $5, now())
    RETURNING ${USER_COLUMNS}
    `,
    [input.firstName, input.lastName, input.email, input.passwordHash, input.role],
  );
  return rows[0];
}
