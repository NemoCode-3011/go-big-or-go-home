import { pool } from '../database/db';

// Returns the new row's id, or null if i've already seen this event: basically a apaystack retry
export async function saveWebhookEvent(eventType: string, providerKey: string, payload: unknown): Promise<number | null> {
  const { rows } = await pool.query<{ id: number }>(
    `
    INSERT INTO webhook_events (event_type, provider_key, payload)
    VALUES ($1, $2, $3)
    ON CONFLICT (provider_key) DO NOTHING
    RETURNING id
    `,
    [eventType, providerKey, JSON.stringify(payload)],
  );
  return rows[0]?.id ?? null;
}

export async function markWebhookProcessed(id: number, error: string | null = null) {
  await pool.query(`UPDATE webhook_events SET processed_at = now(), error = $2 WHERE id = $1`, [id, error]);
}