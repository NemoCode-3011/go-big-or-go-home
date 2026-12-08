import type { PoolClient } from 'pg';
import { pool } from '../database/db';

export const THEMES = ['navy', 'sky', 'lavender'] as const;
export type Theme = (typeof THEMES)[number];

export type LiveCampaign = {
  id: number;
  eyebrow: string;
  headline: string;
  highlight: string;
  subtext: string;
  ctaLabel: string;
  ctaUrl: string;
  announcement: string;
  theme: Theme;
  imageUrl: string | null;
  endsAt: Date;
  collectionSlug: string | null;
  discountCode: string | null;
  discountType: 'percentage' | 'fixed' | null;
  discountValue: number | null;
};

export async function findLiveCampaign() {
  const { rows } = await pool.query<LiveCampaign>(`
    SELECT c.id, c.eyebrow, c.headline, c.highlight, c.subtext, c.cta_label AS "ctaLabel", c.cta_url AS "ctaUrl",
           c.announcement, c.theme, c.image_url AS "imageUrl", c.ends_at AS "endsAt",
           col.slug AS "collectionSlug",
           d.code AS "discountCode", d.type AS "discountType", d.value AS "discountValue"
    FROM campaigns c
    LEFT JOIN collections col ON col.id = c.collection_id AND col.is_active
    -- Only advertise a code that would actually work right now
    LEFT JOIN discounts d ON d.id = c.discount_id AND d.is_active
      AND (d.starts_at IS NULL OR d.starts_at <= now())
      AND (d.ends_at IS NULL OR d.ends_at > now())
      AND (d.usage_limit IS NULL OR d.used_count < d.usage_limit)
    WHERE c.is_active AND c.starts_at <= now() AND c.ends_at > now()
    LIMIT 1
  `);
  return rows[0] ?? null;
}

// ---------- Admin ----------

const STATE = `
  CASE WHEN NOT c.is_active THEN 'off'
       WHEN c.starts_at > now() THEN 'scheduled'
       WHEN c.ends_at <= now() THEN 'ended'
       ELSE 'live' END`;

const COLUMNS = `
  c.id, c.name, c.eyebrow, c.headline, c.highlight, c.subtext, c.cta_label AS "ctaLabel", c.cta_url AS "ctaUrl",
  c.announcement, c.theme, c.image_url AS "imageUrl", c.collection_id AS "collectionId", c.discount_id AS "discountId",
  c.starts_at AS "startsAt", c.ends_at AS "endsAt", c.is_active AS "isActive", ${STATE} AS state`;

export async function findCampaigns() {
  const { rows } = await pool.query(`SELECT ${COLUMNS} FROM campaigns c ORDER BY c.starts_at DESC LIMIT 100`);
  return rows;
}

export async function findCampaign(id: number) {
  const { rows } = await pool.query(`SELECT ${COLUMNS} FROM campaigns c WHERE c.id = $1`, [id]);
  return rows[0] ?? null;
}

// The pickers on the campaign form
export async function findCampaignFormMeta() {
  const [collections, discounts] = await Promise.all([
    pool.query(`
      SELECT col.id, col.name, col.is_active AS "isActive",
             (SELECT COUNT(*)::int FROM collection_products WHERE collection_id = col.id) AS "productCount"
      FROM collections col ORDER BY col.name
    `),
    pool.query(`SELECT id, code, is_active AS "isActive" FROM discounts ORDER BY created_at DESC LIMIT 200`),
  ]);
  return { collections: collections.rows, discounts: discounts.rows };
}

export type CampaignInput = {
  name: string;
  eyebrow: string;
  headline: string;
  highlight: string;
  subtext: string;
  ctaLabel: string;
  ctaUrl: string;
  announcement: string;
  theme: Theme;
  collectionId: number | null;
  discountId: number | null;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
};

const values = (c: CampaignInput) => [
  c.name, c.eyebrow, c.headline, c.highlight, c.subtext, c.ctaLabel, c.ctaUrl, c.announcement, c.theme,
  c.collectionId, c.discountId, c.startsAt, c.endsAt, c.isActive,
];

export async function insertCampaign(db: PoolClient, input: CampaignInput) {
  const { rows } = await db.query<{ id: number }>(
    `
    INSERT INTO campaigns (name, eyebrow, headline, highlight, subtext, cta_label, cta_url, announcement, theme,
                           collection_id, discount_id, starts_at, ends_at, is_active)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
    RETURNING id
    `,
    values(input),
  );
  return rows[0].id;
}

export async function updateCampaign(db: PoolClient, id: number, input: CampaignInput) {
  const { rowCount } = await db.query(
    `
    UPDATE campaigns SET name = $2, eyebrow = $3, headline = $4, highlight = $5, subtext = $6, cta_label = $7,
           cta_url = $8, announcement = $9, theme = $10, collection_id = $11, discount_id = $12,
           starts_at = $13, ends_at = $14, is_active = $15, updated_at = now()
    WHERE id = $1
    `,
    [id, ...values(input)],
  );
  return Boolean(rowCount);
}

export async function setCampaignActive(db: PoolClient, id: number, isActive: boolean) {
  const { rowCount } = await db.query(`UPDATE campaigns SET is_active = $2, updated_at = now() WHERE id = $1`, [id, isActive]);
  return Boolean(rowCount);
}

// Swaps the banner image and hands back the old one, so its file can be deleted
export async function setCampaignImage(db: PoolClient, id: number, url: string | null) {
  const { rows } = await db.query<{ old: string | null }>(`SELECT image_url AS old FROM campaigns WHERE id = $1 FOR UPDATE`, [id]);
  if (!rows[0]) return { found: false as const };
  await db.query(`UPDATE campaigns SET image_url = $2, updated_at = now() WHERE id = $1`, [id, url]);
  return { found: true as const, oldUrl: rows[0].old };
}