import type { PoolClient } from "pg";
import { pool } from "./db";
import { slugify } from "../utils/slugify";
import { NIGERIAN_STATES } from "../utils/nigeria";

// Sample data for seeding the database

const CATEGORIES = [
  {
    name: "Consoles & Handhelds",
    slug: "consoles-handhelds",
    subs: ["Home Consoles", "Handhelds"],
    attrs: ["platform", "storage_gb", "output_resolution", "output_refresh_hz"],
  },
  {
    name: "Video Games",
    slug: "video-games",
    subs: ["PlayStation Games", "Xbox Games", "Nintendo Games", "PC Games"],
    attrs: ["platform", "genre", "age_rating"],
  },
  {
    name: "Controllers",
    slug: "controllers",
    subs: ["Console Controllers", "PC Controllers"],
    attrs: ["compatible_platforms", "connection"],
  },
  {
    name: "Gaming PCs & Components",
    slug: "gaming-pcs-components",
    subs: [
      "Prebuilt PCs",
      "Graphics Cards",
      "Processors",
      "Motherboards",
      "Memory",
      "Storage",
      "Power Supplies",
      "Cases",
    ],
    attrs: [
      "cpu_model",
      "gpu_model",
      "ram_gb",
      "storage_gb",
      "vram_gb",
      "gpu_length_mm",
      "tdp_w",
      "socket",
      "memory_type",
      "psu_wattage_w",
      "max_gpu_length_mm",
    ],
  },
  {
    name: "Gaming Peripherals",
    slug: "gaming-peripherals",
    subs: ["Headsets", "Keyboards", "Mice", "Monitors"],
    attrs: [
      "connection",
      "compatible_platforms",
      "refresh_rate_hz",
      "resolution",
      "panel_type",
      "screen_size_in",
    ],
  },
  {
    name: "Gaming Accessories",
    slug: "gaming-accessories",
    subs: ["Chairs", "Stands & Docks", "Cables & Chargers"],
    attrs: ["compatible_platforms", "max_load_kg", "material"],
  },
  {
    name: "Gaming Culture & Collectibles",
    slug: "gaming-culture-collectibles",
    subs: ["Figures", "Apparel"],
    attrs: ["material"],
  },
];

const ATTRIBUTES = [
  { slug: "platform", name: "Platform", type: "text" },
  {
    slug: "compatible_platforms",
    name: "Compatible platforms",
    type: "text",
    multi: true,
  },
  { slug: "storage_gb", name: "Storage", type: "number", unit: "GB" },
  { slug: "genre", name: "Genre", type: "text" },
  { slug: "age_rating", name: "Age rating", type: "text" },
  { slug: "connection", name: "Connection", type: "text" },
  { slug: "cpu_model", name: "Processor", type: "text" },
  { slug: "gpu_model", name: "Graphics card", type: "text" },
  { slug: "ram_gb", name: "Memory", type: "number", unit: "GB" },
  { slug: "vram_gb", name: "Video memory", type: "number", unit: "GB" },
  { slug: "gpu_length_mm", name: "Card length", type: "number", unit: "mm" },
  { slug: "tdp_w", name: "Power draw", type: "number", unit: "W" },
  { slug: "refresh_rate_hz", name: "Refresh rate", type: "number", unit: "Hz" },
  { slug: "resolution", name: "Resolution", type: "text" },
  { slug: "panel_type", name: "Panel type", type: "text" },
  { slug: "screen_size_in", name: "Screen size", type: "number", unit: "in" },
  { slug: "max_load_kg", name: "Maximum load", type: "number", unit: "kg" },
  { slug: "material", name: "Material", type: "text" },
  // What the setup builder checks compatibility with
  { slug: "socket", name: "Socket", type: "text" },
  { slug: "memory_type", name: "Memory type", type: "text" },
  { slug: "psu_wattage_w", name: "Wattage", type: "number", unit: "W" },
  { slug: "max_gpu_length_mm", name: "Max graphics card length", type: "number", unit: "mm" },
  { slug: "output_resolution", name: "Max output resolution", type: "text" },
  { slug: "output_refresh_hz", name: "Max output refresh rate", type: "number", unit: "Hz" },
];

const BRANDS = ["GBGH Builds"];
const OPTION_TYPES = ["Edition", "Colour", "Platform", "Configuration", "Size"];

type SeedVariant = {
  sku: string;
  name: string;
  price: number;
  stock: number;
  options?: Record<string, string>;
};
type SeedProduct = {
  name: string;
  category: string;
  subcategory: string;
  brand?: string;
  image?: string; // file name in client/public/products
  description: string;
  specs: Record<string, string | number | string[]>;
  variants: SeedVariant[];
};

const PRODUCTS: SeedProduct[] = [
  {
    name: "Vanguard Gaming PC",
    category: "gaming-pcs-components",
    subcategory: "Prebuilt PCs",
     brand: "GBGH Builds",
    image: "vanguard.webp",
    description: "Ready-to-play desktop tuned for 1440p gaming.",
    specs: {
      cpu_model: "AMD Ryzen 7 7800X3D",
      gpu_model: "NVIDIA GeForce RTX 4070 Super",
      ram_gb: 32,
      storage_gb: 2000,
    },
    variants: [
      {
        sku: "PC-VANGUARD-STD",
        name: "Standard",
        price: 2_800_000,
        stock: 4,
        options: { Configuration: "Standard" },
      },
      {
        sku: "PC-VANGUARD-PRO",
        name: "Pro",
        price: 3_900_000,
        stock: 2,
        options: { Configuration: "Pro" },
      },
    ],
  },
];
// ---------- Helper ----------

// Inserts one row and returns it. $1, $2… are parameters: pg sends the values
// separately from the SQL, so data can never be run as SQL (no SQL injection).
async function insert(
  client: PoolClient,
  table: string,
  row: Record<string, unknown>,
) {
  const columns = Object.keys(row);
  const placeholders = columns.map((_, i) => `$${i + 1}`).join(", ");
  const { rows } = await client.query(
    `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${placeholders}) RETURNING *`,
    Object.values(row),
  );
  return rows[0];
}

// ---------- Seed ----------

async function seed() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Start clean every time, so the seed can be re-run safely
    await client.query(
      "TRUNCATE categories, brands, option_types, attributes, collections, currencies, delivery_zones, discounts, orders RESTART IDENTITY CASCADE",
    );

    const categoryIds = new Map<string, number>();
    const subcategoryIds = new Map<string, number>();
    const brandIds = new Map<string, number>();
    const optionTypeIds = new Map<string, number>();
    const attributeInfo = new Map<string, { id: number; type: string }>();

    for (const a of ATTRIBUTES) {
      const row = await insert(client, "attributes", {
        name: a.name,
        slug: a.slug,
        value_type: a.type,
        unit: a.unit ?? null,
        is_multi_value: a.multi ?? false,
      });
      attributeInfo.set(a.slug, { id: row.id, type: a.type });
    }

    for (const [i, c] of CATEGORIES.entries()) {
      const cat = await insert(client, "categories", {
        name: c.name,
        slug: c.slug,
        display_order: i,
      });
      categoryIds.set(c.slug, cat.id);

      for (const [j, subName] of c.subs.entries()) {
        const sub = await insert(client, "subcategories", {
          category_id: cat.id,
          name: subName,
          slug: slugify(subName),
          display_order: j,
        });
        subcategoryIds.set(`${c.slug}/${subName}`, sub.id);
      }

      for (const [k, attrSlug] of c.attrs.entries()) {
        await insert(client, "category_attributes", {
          category_id: cat.id,
          attribute_id: attributeInfo.get(attrSlug)!.id,
          display_order: k,
        });
      }
    }

    for (const name of BRANDS) {
      const row = await insert(client, "brands", { name, slug: slugify(name) });
      brandIds.set(name, row.id);
    }

    for (const name of OPTION_TYPES) {
      const row = await insert(client, "option_types", {
        name,
        slug: slugify(name),
      });
      optionTypeIds.set(name, row.id);
    }

    for (const p of PRODUCTS) {
      const product = await insert(client, "products", {
        category_id: categoryIds.get(p.category),
        subcategory_id: subcategoryIds.get(`${p.category}/${p.subcategory}`),
        brand_id: p.brand ? brandIds.get(p.brand) : null,
        name: p.name,
        slug: slugify(p.name),
        description: p.description,
        status: "published",
      });

      if (p.image) {
        await insert(client, "product_images", {
          product_id: product.id,
          image_url: `/products/${p.image}`,
          alt_text: p.name,
          is_primary: true,
        });
      }

      // Specs: put each value in the column that matches the attribute's type.
      // Multi-value specs (arrays) become one row per value.
      for (const [slug, value] of Object.entries(p.specs)) {
        const attr = attributeInfo.get(slug)!;
        const values = Array.isArray(value) ? value : [value];
        for (const v of values) {
          await insert(client, "product_attribute_values", {
            product_id: product.id,
            attribute_id: attr.id,
            text_value: attr.type === "text" ? v : null,
            numeric_value: attr.type === "number" ? v : null,
            boolean_value: attr.type === "boolean" ? v : null,
          });
        }
      }

      for (const [i, v] of p.variants.entries()) {
        const variant = await insert(client, "product_variants", {
          product_id: product.id,
          sku: v.sku,
          name: v.name,
          price_kobo: v.price * 100, // naira -> kobo
          is_default: i === 0,
        });

        await insert(client, "inventory", {
          variant_id: variant.id,
          quantity_on_hand: v.stock,
        });

        for (const [optionName, optionValue] of Object.entries(
          v.options ?? {},
        )) {
          await insert(client, "variant_option_values", {
            variant_id: variant.id,
            option_type_id: optionTypeIds.get(optionName),
            value: optionValue,
          });
        }
      }
    }
   

    // ---------- Checkout settings (sample values; real ones are set in the admin later) ----------

    // Sample exchange rates, NOT live market rates
    await insert(client, "currencies", {
      code: "NGN",
      name: "Nigerian naira",
      symbol: "₦",
      ngn_per_unit: 1,
      can_charge: true,
      display_order: 0,
    });
    await insert(client, "currencies", {
      code: "USD",
      name: "US dollar",
      symbol: "$",
      ngn_per_unit: 1500,
      can_charge: true,
      display_order: 1,
    });
    await insert(client, "currencies", {
      code: "GBP",
      name: "British pound",
      symbol: "£",
      ngn_per_unit: 2000,
      can_charge: false,
      display_order: 2,
    });

    const southWest = ["Ogun", "Oyo", "Osun", "Ondo", "Ekiti"];
    await insert(client, "delivery_zones", {
      name: "Lagos",
      states: ["Lagos"],
      fee_kobo: 3_500_00,
      min_days: 1,
      max_days: 2,
    });
    await insert(client, "delivery_zones", {
      name: "South-West",
      states: southWest,
      fee_kobo: 5_000_00,
      min_days: 2,
      max_days: 4,
    });
    await insert(client, "delivery_zones", {
      name: "Rest of Nigeria",
      states: NIGERIAN_STATES.filter(
        (s) => s !== "Lagos" && !southWest.includes(s),
      ),
      fee_kobo: 7_500_00,
      min_days: 3,
      max_days: 7,
    });

    await insert(client, "discounts", {
      code: "WELCOME10",
      type: "percentage",
      value: 10,
    });
    await insert(client, "discounts", {
      code: "GOBIG5000",
      type: "fixed",
      value: 5_000_00,
      min_subtotal_kobo: 100_000_00,
    });
    await insert(client, "discounts", {
      code: "OLDCODE",
      type: "percentage",
      value: 15,
      ends_at: "2025-01-01T00:00:00Z",
    });

    await client.query("COMMIT");
    console.log(
      `Seeded ${CATEGORIES.length} categories and ${PRODUCTS.length} products`,
    );
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

seed()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
