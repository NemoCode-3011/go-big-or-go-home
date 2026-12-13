import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { pool } from '../../src/database/db';
import { redis } from '../../src/database/redis';
import { checkBuild } from '../../src/services/builder.service';
import { resetDatabase, seedStore } from './fixtures';

const ids: Record<string, number> = {};

// A product in a subcategory with some specs, and its one variant
async function addProduct(key: string, subcategory: string, specs: Record<string, string | string[]>, stock = 5) {
  const { rows: [sub] } = await pool.query<{ id: number; categoryId: number }>(
    `SELECT id, category_id AS "categoryId" FROM subcategories WHERE slug = $1`,
    [subcategory],
  );
  const { rows: [p] } = await pool.query<{ id: number }>(
    `INSERT INTO products (category_id, subcategory_id, name, slug, status) VALUES ($1, $2, $3, $3, 'published') RETURNING id`,
    [sub.categoryId, sub.id, key],
  );
  const { rows: [v] } = await pool.query<{ id: number }>(
    `INSERT INTO product_variants (product_id, sku, name, price_kobo, is_default) VALUES ($1, $2, 'Standard', 5000000, true) RETURNING id`,
    [p.id, `SKU-${key}`],
  );
  await pool.query(`INSERT INTO inventory (variant_id, quantity_on_hand) VALUES ($1, $2)`, [v.id, stock]);
  for (const [slug, value] of Object.entries(specs)) {
    for (const one of Array.isArray(value) ? value : [value]) {
      await pool.query(
        `INSERT INTO product_attribute_values (product_id, attribute_id, text_value) SELECT $1, id, $3 FROM attributes WHERE slug = $2`,
        [p.id, slug, one],
      );
    }
  }
  ids[key] = v.id;
}

beforeEach(async () => {
  await resetDatabase();
  await seedStore({ stock: 5 });
  // The specs the builder reads (the test database has no seed data)
  await pool.query(
    `INSERT INTO attributes (name, slug, value_type, is_multi_value) VALUES
       ('Platform', 'platform', 'text', false), ('Compatible platforms', 'compatible_platforms', 'text', true)
     ON CONFLICT (slug) DO NOTHING`,
  );
  const { rows: [cat] } = await pool.query<{ id: number }>(`SELECT id FROM categories LIMIT 1`);
  for (const slug of ['home-consoles', 'handhelds', 'console-controllers']) {
    await pool.query(`INSERT INTO subcategories (category_id, name, slug) VALUES ($1, $2, $2)`, [cat.id, slug]);
  }
  await addProduct('ps5', 'home-consoles', { platform: 'PS5' });
  await addProduct('rog-ally', 'handhelds', { platform: 'PC' });
  await addProduct('dualsense', 'console-controllers', { compatible_platforms: ['PS5', 'PC'] });
  await addProduct('switch-pro', 'console-controllers', { compatible_platforms: ['Nintendo Switch'] });
});

afterAll(async () => {
  redis.disconnect();
  await pool.end();
});

describe('checking a console setup', () => {
  it("doesn't offer PC handhelds as consoles", async () => {
    const result = await checkBuild({ base: 'console', complete: false, picks: [] });
    const consoles = result.slots.find((s) => s.key === 'console')!.candidates.map((c) => c.name);
    expect(consoles).toEqual(['ps5']);
  });

  it('marks parts that clash with the chosen console, and says why', async () => {
    const result = await checkBuild({ base: 'console', complete: false, picks: [{ slot: 'console', variantId: ids.ps5, quantity: 1 }] });
    const controllers = result.slots.find((s) => s.key === 'controller')!.candidates;
    expect(controllers.find((c) => c.name === 'dualsense')!.problem).toBeNull();
    expect(controllers.find((c) => c.name === 'switch-pro')!.problem).toContain("doesn't work with the ps5");
  });

  it('can be added to the bag once it fits, with the total worked out on the server', async () => {
    const result = await checkBuild({
      base: 'console',
      complete: false,
      picks: [
        { slot: 'console', variantId: ids.ps5, quantity: 1 },
        { slot: 'controller', variantId: ids.dualsense, quantity: 2 },
      ],
    });
    expect(result.issues).toEqual([]);
    expect(result.canAdd).toBe(true);
    expect(result.totalKobo).toBe(3 * 5000000);
  });

  it("can't be added while something clashes", async () => {
    const result = await checkBuild({
      base: 'console',
      complete: false,
      picks: [
        { slot: 'console', variantId: ids.ps5, quantity: 1 },
        { slot: 'controller', variantId: ids['switch-pro'], quantity: 1 },
      ],
    });
    expect(result.canAdd).toBe(false);
  });

  it('ignores picks that are not real or not for that slot', async () => {
    const result = await checkBuild({
      base: 'console',
      complete: false,
      picks: [
        { slot: 'console', variantId: 999_999, quantity: 1 },
        { slot: 'console', variantId: ids.dualsense, quantity: 1 }, // a controller is not a console
      ],
    });
    expect(result.picks).toEqual([]);
    expect(result.missing).toEqual(['Console']);
  });
});
