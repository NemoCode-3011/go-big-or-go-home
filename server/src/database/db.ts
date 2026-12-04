import pg from 'pg';
import { env } from '../config/env';

// Postgres sends BIGINT (20) and NUMERIC (1700) as strings to avoid losing precision.
pg.types.setTypeParser(20, (value) => Number(value));
pg.types.setTypeParser(1700, (value) => parseFloat(value));

// A pool keeps a few database connections open and shares them between requests.
export const pool = new pg.Pool({ connectionString: env.databaseUrl });