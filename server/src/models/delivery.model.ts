import { pool } from '../database/db';

export type DeliveryZone = { name: string; feeKobo: number; minDays: number; maxDays: number };

// "$1 = ANY(states)" means "is this state one of the items in the array?"
export async function findZoneForState(state: string): Promise<DeliveryZone | null> {
  const { rows } = await pool.query<DeliveryZone>(
    `
    SELECT name, fee_kobo AS "feeKobo", min_days AS "minDays", max_days AS "maxDays"
    FROM delivery_zones
    WHERE is_active AND $1 = ANY(states)
    LIMIT 1
    `,
    [state],
  );
  return rows[0] ?? null;
}
