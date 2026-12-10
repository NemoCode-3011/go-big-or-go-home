import pg from 'pg';
import { env } from '../config/env';
import type { PoolClient } from 'pg';

// Postgres sends BIGINT (20) and NUMERIC (1700) as strings to avoid losing precision.
pg.types.setTypeParser(20, (value) => Number(value));
pg.types.setTypeParser(1700, (value) => parseFloat(value));

// A pool keeps a few database connections open and shares them between requests.
export const pool = new pg.Pool({
  connectionString: env.databaseUrl,
  keepAlive: true, // small "still here" signals, so networks don't silently drop quiet connections
});

// A quiet connection can be closed by the database or the network (Neon pauses when idle).
// Without this listener, that error would crash the whole server. The pool simply opens
// a fresh connection the next time one is needed.
pool.on('error', (err) => {
  console.error('A database connection dropped (the pool will reconnect):', err.message);
});
// Also listen on each connection itself, so a drop while it's BUSY (mid-query, or waiting
// inside a transaction) is handled too. The query in flight fails with a normal error instead.
pool.on('connect', (client) => {
  client.on('error', (err) => {
    console.error('A database connection dropped while in use:', err.message);
  });
});

// Runs fn inside BEGIN/COMMIT, and rolls back if anything throws.
// <T> is a generic: whatever fn returns, withTransaction returns the same type.
export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  let broken: Error | undefined;
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      broken = rollbackErr as Error;
    }
    throw err;
  } finally {
    // Passing an error tells the pool to throw this connection away instead of reusing a dead one
    client.release(broken);
  }
}