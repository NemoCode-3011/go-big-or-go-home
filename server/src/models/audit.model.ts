import type { PoolClient } from 'pg';
import { pool } from '../database/db';

// Works with the pool or with a transaction's client, so a change and its log entry
// can be saved together: either both are saved or neither is.
type Db = Pick<PoolClient, 'query'>;

type AdminAction = {
  userId: number | null;          // null when it came from a command-line script
  action: string;                 // e.g. 'order.shipped'
  entityType: string;             // e.g. 'order'
  entityId?: string | number;
  details?: Record<string, unknown>;
};

export async function logAdminAction(entry: AdminAction, db: Db = pool) {
  await db.query(
    `INSERT INTO admin_actions (user_id, action, entity_type, entity_id, details)
     VALUES ($1, $2, $3, $4, $5)`,
    [entry.userId, entry.action, entry.entityType, entry.entityId?.toString() ?? null, entry.details ?? {}],
  );
}