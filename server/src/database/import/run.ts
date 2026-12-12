import type { PoolClient } from "pg";
import { pool, withTransaction } from "../db";
import { slugify } from "../../utils/slugify";
import { GAMES, HARDWARE, PLATFORMS, type AttrValue } from "./catalogue";
import { fetchIcecat, fetchRawgGame, wait } from "./sources";

// Assumption: Nigerian shelf prices sit roughly 30% above US prices once shipping and duties are in.
const NIGERIA_MARKUP = 1.3;

// What the homepage shows first. Matched by product name, in this order.
const FEATURED = [
  "Grand Theft Auto VI (PS5)",
  "PlayStation 5",
  "ASUS ROG Xbox Ally X",
  "Nintendo Switch OLED",
  'Samsung Odyssey OLED G8 32"',
  "ASUS TUF Gaming GeForce RTX 5080 OC 16GB",
  "HyperX Cloud III",
  "GBGH Apex Gaming Chair",
];

type Lookups = {
  subcategories: Map<string, { id: number; categoryId: number }>;
  attributes: Map<string, { id: number; type: string }>;
  optionTypes: Map<string, number>;
  ngnPerUsd: number;
};

type VariantInput = {
  sku: string;
  name: string;
  priceKobo: number;
  compareAtKobo: number | null;
  option?: { type: string; value: string };
};

type ProductInput = {
  source: "icecat" | "rawg" | "manual";
  externalId: string;
  name: string;
  brand: string | null;
  subcategory: string;
  description: string;
  images: string[];
  attributes: Record<string, AttrValue>;
  variants: VariantInput[];
};

// ---------- Helpers ----------

// A small, stable hash: the same SKU always gives the same number, so generated stock
// and deals don't reshuffle every time the import runs.
function hash(text: string) {
  let h = 2166136261;
  for (const ch of text) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Most items are in stock, about 14% are low (1–4) and about 6% are sold out, so every badge gets shown.
function stockFor(sku: string) {
  const n = hash(sku) % 100;
  if (n < 6) return 0;
  if (n < 20) return 1 + (n % 4);
  return 6 + (n % 20);
}

// USD to kobo, rounded UP to the nearest ₦500 so prices look like real shelf prices.
function usdToKobo(usd: number, ngnPerUsd: number) {
  const naira = usd * ngnPerUsd * NIGERIA_MARKUP;
  return Math.ceil(naira / 500) * 500 * 100;
}

function priced(
  sku: string,
  name: string,
  usd: number,
  lk: Lookups,
  option?: VariantInput["option"],
): VariantInput {
  const priceKobo = usdToKobo(usd, lk.ngnPerUsd);
  // About 1 in 8 products gets a "was" price, so sale badges and the deals row have something to show.
  const compareAtKobo =
    hash(sku) % 8 === 0
      ? Math.ceil((priceKobo * 1.15) / 50_000) * 50_000
      : null;
  return { sku, name, priceKobo, compareAtKobo, option };
}

const toSku = (...parts: string[]) =>
  parts
    .join("-")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function gamePriceUsd(released: Date | null) {
  if (!released) return 49.99;
  const ageDays = (Date.now() - released.getTime()) / 86_400_000;
  if (ageDays < 365) return 69.99;
  if (ageDays < 3 * 365) return 49.99;
  return 29.99;
}

// ---------- Database ----------

async function loadLookups(): Promise<Lookups> {
  // Four independent queries, so run them at the same time instead of one after another.
  const [subs, attrs, options, usd] = await Promise.all([
    pool.query<{ id: number; category_id: number; slug: string }>(
      "SELECT id, category_id, slug FROM subcategories",
    ),
    pool.query<{ id: number; slug: string; value_type: string }>(
      "SELECT id, slug, value_type FROM attributes",
    ),
    pool.query<{ id: number; name: string }>(
      "SELECT id, name FROM option_types",
    ),
    pool.query<{ ngn_per_unit: number }>(
      "SELECT ngn_per_unit FROM currencies WHERE code = 'USD'",
    ),
  ]);
  if (!usd.rows[0])
    throw new Error("No USD rate found. Run npm run seed first.");

  return {
    subcategories: new Map(
      subs.rows.map((r) => [r.slug, { id: r.id, categoryId: r.category_id }]),
    ),
    attributes: new Map(
      attrs.rows.map((r) => [r.slug, { id: r.id, type: r.value_type }]),
    ),
    optionTypes: new Map(options.rows.map((r) => [r.name, r.id])),
    ngnPerUsd: Number(usd.rows[0].ngn_per_unit),
  };
}

// A home connection to Neon sometimes drops in the middle of an import.
// Saving a product is safe to repeat (a failed save is rolled back, and a re-save updates
// what's there), so a dropped save is tried again, up to three times, before giving up.
async function saveWithRetry(save: (client: PoolClient) => Promise<unknown>) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await withTransaction(save);
    } catch (err) {
      const dropped = /ECONNRESET|ETIMEDOUT|EPIPE|Connection terminated/i.test((err as Error).message);
      if (!dropped || attempt === 3) throw err;
      console.log(`   …connection dropped, trying again (${attempt + 1} of 3)`);
      await wait(1000 * attempt); // give the network a moment
    }
  }
}

async function saveProduct(client: PoolClient, p: ProductInput, lk: Lookups) {
  const sub = lk.subcategories.get(p.subcategory);
  // Staff have changed this one in the admin: don't overwrite their work
const { rows: existing } = await pool.query<{ edited: boolean }>(
  `SELECT edited_in_admin AS edited FROM products WHERE source = $1 AND external_id = $2`,
  [p.source, p.externalId],
);
if (existing[0]?.edited) {
  console.log(`  skipped ${p.name} (edited in admin)`);
  return;
}
  if (!sub) throw new Error(`unknown subcategory "${p.subcategory}"`);
  let brandId: number | null = null;
  if (p.brand) {
    // DO UPDATE (rather than DO NOTHING) so RETURNING gives us the id even when the brand already exists.
    const { rows } = await client.query<{ id: number }>(
      `INSERT INTO brands (name, slug) VALUES ($1, $2)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [p.brand, slugify(p.brand)],
    );
    brandId = rows[0].id;
  }

  // New product: insert it. Seen before: update it. The slug isn't touched on update,
  // so product URLs stay the same between runs.
  const {
    rows: [product],
  } = await client.query<{ id: number }>(
    `INSERT INTO products (category_id, subcategory_id, brand_id, name, slug, description, status, source, external_id)
     VALUES ($1, $2, $3, $4, $5, $6, 'published', $7, $8)
     ON CONFLICT (source, external_id) WHERE external_id IS NOT NULL
     DO UPDATE SET category_id = EXCLUDED.category_id, subcategory_id = EXCLUDED.subcategory_id,
       brand_id = EXCLUDED.brand_id, name = EXCLUDED.name, description = EXCLUDED.description,
       updated_at = now()
     RETURNING id`,
    [
      sub.categoryId,
      sub.id,
      brandId,
      p.name,
      slugify(p.name),
      p.description,
      p.source,
      p.externalId,
    ],
  );

  // Images and specs get replaced each run. Nothing else references them, so wiping them is safe.
  await client.query("DELETE FROM product_images WHERE product_id = $1", [
    product.id,
  ]);
  for (const [i, url] of p.images.entries()) {
    await client.query(
      `INSERT INTO product_images (product_id, image_url, alt_text, is_primary, display_order)
       VALUES ($1, $2, $3, $4, $5)`,
      [product.id, url, p.name, i === 0, i],
    );
  }

  await client.query(
    "DELETE FROM product_attribute_values WHERE product_id = $1",
    [product.id],
  );
  for (const [slug, value] of Object.entries(p.attributes)) {
    const attr = lk.attributes.get(slug);
    if (!attr) throw new Error(`unknown attribute "${slug}"`);
    for (const v of Array.isArray(value) ? value : [value]) {
      await client.query(
        `INSERT INTO product_attribute_values (product_id, attribute_id, text_value, numeric_value)
         VALUES ($1, $2, $3, $4)`,
        [
          product.id,
          attr.id,
          attr.type === "text" ? String(v) : null,
          attr.type === "number" ? v : null,
        ],
      );
    }
  }

  // Variants are NOT deleted: carts and orders point at them. They're upserted by SKU instead.
  for (const [i, v] of p.variants.entries()) {
    const {
      rows: [variant],
    } = await client.query<{ id: number }>(
      `INSERT INTO product_variants (product_id, sku, name, price_kobo, compare_at_price_kobo, is_default)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (sku) DO UPDATE SET name = EXCLUDED.name, price_kobo = EXCLUDED.price_kobo,
         compare_at_price_kobo = EXCLUDED.compare_at_price_kobo, updated_at = now()
       RETURNING id`,
      [product.id, v.sku, v.name, v.priceKobo, v.compareAtKobo, i === 0],
    );

    // DO NOTHING: stock is only set when the variant is first created. After that it belongs
    // to real sales and the admin.
    await client.query(
      `INSERT INTO inventory (variant_id, quantity_on_hand) VALUES ($1, $2)
       ON CONFLICT (variant_id) DO NOTHING`,
      [variant.id, stockFor(v.sku)],
    );

    if (v.option) {
      const optionTypeId = lk.optionTypes.get(v.option.type);
      if (!optionTypeId)
        throw new Error(`unknown option type "${v.option.type}"`);
      await client.query(
        `INSERT INTO variant_option_values (variant_id, option_type_id, value) VALUES ($1, $2, $3)
         ON CONFLICT (variant_id, option_type_id) DO UPDATE SET value = EXCLUDED.value`,
        [variant.id, optionTypeId, v.option.value],
      );
    }
  }
}

async function setCollection(
  slug: string,
  name: string,
  productNames: string[],
) {
  await withTransaction(async (c) => {
    const {
      rows: [collection],
    } = await c.query<{ id: number }>(
      `INSERT INTO collections (name, slug) VALUES ($1, $2)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [name, slug],
    );
    await c.query("DELETE FROM collection_products WHERE collection_id = $1", [
      collection.id,
    ]);

    const { rows } = await c.query<{ id: number; name: string }>(
      `SELECT id, name FROM products WHERE name = ANY($1) AND status = 'published'`,
      [productNames],
    );
    // Postgres returns rows in any order, so re-apply the order we asked for.
    const idByName = new Map(rows.map((r) => [r.name, r.id]));
    let order = 0;
    for (const n of productNames) {
      const id = idByName.get(n);
      if (!id) continue;
      await c.query(
        "INSERT INTO collection_products (collection_id, product_id, display_order) VALUES ($1, $2, $3)",
        [collection.id, id, order++],
      );
    }
    console.log(`📦 ${name}: ${order} products`);
  });
}

// ---------- Importers ----------

async function importHardware(lk: Lookups) {
  console.log("\n=== Hardware ===");
  const failed: string[] = [];

  for (const item of HARDWARE) {
    try {
      let content: {
        description: string;
        images: string[];
        externalId: string;
        baseSku: string;
        from: string;
      };

      if (item.source === "icecat") {
        const ic = await fetchIcecat(item.icecat.brand, item.icecat.code);
        content = {
          description: ic.description,
          images: ic.images,
          externalId: `${item.icecat.brand}:${item.icecat.code}`,
          baseSku: toSku(item.brand, item.icecat.code),
          from: `Icecat: "${ic.title}"`,
        };
        await wait(300); // stay polite to Icecat
      } else {
        content = {
          description: item.description,
          images: item.images,
          externalId: slugify(item.name),
          baseSku: toSku("GBGH", slugify(item.name)),
          from: "manual",
        };
      }

      const list = item.variants ?? [
        { name: "Standard", priceUsd: item.priceUsd },
      ];
      const variants = list.map((v) =>
        priced(
          list.length > 1 ? toSku(content.baseSku, v.name) : content.baseSku,
          v.name,
          v.priceUsd,
          lk,
          item.variantOption
            ? { type: item.variantOption, value: v.name }
            : undefined,
        ),
      );

      await saveWithRetry((c) =>
        saveProduct(
          c,
          {
            source: item.source,
            externalId: content.externalId,
            name: item.name,
            brand: item.brand,
            subcategory: item.subcategory,
            description: content.description,
            images: content.images,
            attributes: item.attributes,
            variants,
          },
          lk,
        ),
      );
      // Log what Icecat actually returned, so a wrong product code shows up straight away.
      console.log(`✅ ${item.name}  ←  ${content.from}`);
    } catch (err) {
      failed.push(item.name);
      console.log(`❌ ${item.name}: ${(err as Error).message}`);
    }
  }

  console.log(
    `\nHardware: ${HARDWARE.length - failed.length} saved, ${failed.length} skipped`,
  );
}

async function importGames(lk: Lookups) {
  console.log("\n=== Games ===");
  const failed: string[] = [];
  const seen = new Map<number, string>(); // RAWG id -> our title, to catch two titles matching one game
  const newest: { name: string; released: number }[] = [];

  for (const g of GAMES) {
    try {
      const game = await fetchRawgGame(g.title, g.year);
      const date = game.released?.toISOString().slice(0, 10) ?? "no date";

      // Don't sell what isn't out. TBA or a future date means skip for now; a re-run later picks it up.
      if (game.tba || (game.released && game.released.getTime() > Date.now())) {
        throw new Error(
          `not released yet (RAWG: "${game.name}", ${game.tba ? "TBA" : date})`,
        );
      }
      // If two of our titles land on the same RAWG game, the second would overwrite the first.
      if (seen.has(game.id)) {
        throw new Error(
          `matched the same RAWG game as "${seen.get(game.id)}" ("${game.name}")`,
        );
      }
      seen.set(game.id, g.title);

      const usd = gamePriceUsd(game.released);

      for (const key of g.platforms) {
        const platform = PLATFORMS[key];
        const sku = toSku("GAME", String(game.id), key);

        await saveWithRetry((c) =>
          saveProduct(
            c,
            {
              source: "rawg",
              externalId: `${game.id}:${key}`,
              name: `${g.title} (${platform.label})`,
              brand: null,
              subcategory: platform.subcategory,
              description: game.description,
              images: game.images,
              attributes: {
                platform: platform.label,
                ...(game.genre && { genre: game.genre }),
                ...(game.ageRating && { age_rating: game.ageRating }),
              },
              variants: [
                priced(sku, "Standard Edition", usd, lk, {
                  type: "Platform",
                  value: platform.label,
                }),
              ],
            },
            lk,
          ),
        );
      }

      // One entry per title (its first platform), so "New releases" doesn't show FC 26 three times.
      if (game.released) {
        newest.push({
          name: `${g.title} (${PLATFORMS[g.platforms[0]].label})`,
          released: game.released.getTime(),
        });
      }

      console.log(
        `✅ ${g.title} × ${g.platforms.length}  ←  RAWG: "${game.name}" (${date})`,
      );
      await wait(250);
    } catch (err) {
      failed.push(g.title);
      console.log(`❌ ${g.title}: ${(err as Error).message}`);
    }
  }

  console.log(
    `\nGames: ${GAMES.length - failed.length} titles saved, ${failed.length} skipped`,
  );
  // The 12 newest titles, newest first.
  return newest
    .sort((a, b) => b.released - a.released)
    .slice(0, 12)
    .map((n) => n.name);
}

// ---------- Run ----------

const only = process.argv[2];
if (only && only !== "hardware" && only !== "games") {
  console.error("Usage: npm run import [-- hardware | games]");
  process.exit(1);
}

async function main() {
  const lk = await loadLookups();

  if (only !== "games") await importHardware(lk);
  if (only !== "hardware") {
    const newest = await importGames(lk);
    await setCollection("new-releases", "New releases", newest);
  }
  await setCollection("featured", "Featured", FEATURED);

  // Products changed, so rebuild their search documents
  await pool.query("SELECT refresh_product_search()");
  console.log("🔎 Search index refreshed");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());