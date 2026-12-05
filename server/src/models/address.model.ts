import { pool, withTransaction } from "../database/db";
import type { AddressInput } from "../validators/account.validator";

export const MAX_ADDRESSES = 10;

export type Address = {
  id: number;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  isDefault: boolean;
};

const COLUMNS = `id, full_name AS "fullName", phone, line1, line2, city, state, is_default AS "isDefault"`;

// Every query includes "user_id = $1", so users can only ever reach their own addresses
export async function listAddresses(userId: number): Promise<Address[]> {
  const { rows } = await pool.query<Address>(
    `SELECT ${COLUMNS} FROM addresses WHERE user_id = $1 ORDER BY is_default DESC, created_at DESC`,
    [userId],
  );
  return rows;
}

// Returns null when the user already has the maximum
export async function createAddress(
  userId: number,
  input: AddressInput,
): Promise<Address | null> {
  return withTransaction(async (client) => {
    const { rows: counted } = await client.query<{ count: number }>(
      `SELECT COUNT(*)::int AS count FROM addresses WHERE user_id = $1`,
      [userId],
    );
    const count = counted[0].count;
    if (count >= MAX_ADDRESSES) return null;

    const makeDefault = input.isDefault || count === 0; // the first address is always the default
    if (makeDefault) {
      await client.query(
        `UPDATE addresses SET is_default = false WHERE user_id = $1 AND is_default`,
        [userId],
      );
    }

    const { rows } = await client.query<Address>(
      `
      INSERT INTO addresses (user_id, full_name, phone, line1, line2, city, state, is_default)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING ${COLUMNS}
      `,
      [
        userId,
        input.fullName,
        input.phone,
        input.line1,
        input.line2,
        input.city,
        input.state,
        makeDefault,
      ],
    );
    return rows[0];
  });
}

// Returns null when the address doesn't exist or isn't theirs
export async function updateAddress(
  userId: number,
  id: number,
  input: AddressInput,
): Promise<Address | null> {
  return withTransaction(async (client) => {
    const { rowCount: owned } = await client.query(
      `SELECT 1 FROM addresses WHERE id = $2 AND user_id = $1`,
      [userId, id],
    );
    if (owned !== 1) return null;
    if (input.isDefault) {
      await client.query(
        `UPDATE addresses SET is_default = false WHERE user_id = $1 AND is_default`,
        [userId],
      );
    }
    // isDefault can only switch ON here: to change the default, pick another address
    const { rows } = await client.query<Address>(
      `
      UPDATE addresses
      SET full_name = $3, phone = $4, line1 = $5, line2 = $6, city = $7, state = $8,
          is_default = CASE WHEN $9 THEN true ELSE is_default END,
          updated_at = now()
      WHERE id = $2 AND user_id = $1
      RETURNING ${COLUMNS}
      `,
      [
        userId,
        id,
        input.fullName,
        input.phone,
        input.line1,
        input.line2,
        input.city,
        input.state,
        input.isDefault,
      ],
    );
    return rows[0] ?? null;
  });
}

export async function setDefaultAddress(
  userId: number,
  id: number,
): Promise<boolean> {
  return withTransaction(async (client) => {
    // Check it's theirs first, so a wrong id never clears their current default
    const { rowCount: owned } = await client.query(
      `SELECT 1 FROM addresses WHERE id = $2 AND user_id = $1`,
      [userId, id],
    );
    if (owned !== 1) return false;

    await client.query(
      `UPDATE addresses SET is_default = false WHERE user_id = $1 AND is_default`,
      [userId],
    );
    await client.query(
      `UPDATE addresses SET is_default = true, updated_at = now() WHERE id = $2 AND user_id = $1`,
      [userId, id],
    );
    return true;
  });
}

export async function deleteAddress(
  userId: number,
  id: number,
): Promise<boolean> {
  return withTransaction(async (client) => {
    const { rows } = await client.query<{ isDefault: boolean }>(
      `DELETE FROM addresses WHERE id = $2 AND user_id = $1 RETURNING is_default AS "isDefault"`,
      [userId, id],
    );
    if (!rows[0]) return false;

    // If we deleted the default, promote the newest remaining address
    if (rows[0].isDefault) {
      await client.query(
        `
        UPDATE addresses SET is_default = true
        WHERE id = (SELECT id FROM addresses WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1)
        `,
        [userId],
      );
    }
    return true;
  });
}
