import pg from 'pg';
import { env } from '../config/env';
import type { PoolClient } from 'pg';

// Postgres sends BIGINT (20) and NUMERIC (1700) as strings to avoid losing precision.
pg.types.setTypeParser(20, (value) => Number(value));
pg.types.setTypeParser(1700, (value) => parseFloat(value));

// A pool keeps a few database connections open and shares them between requests.
export const pool = new pg.Pool({ connectionString: env.databaseUrl });


// Runs fn inside BEGIN/COMMIT, and rolls back if anything throws.
// <T> is a generic: whatever fn returns, withTransaction returns the same type.
export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}