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
    attrs: ["platform", "storage_gb"],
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
];

const BRANDS = [
  "Sony",
  "Microsoft",
  "Nintendo",
  "ASUS",
  "Logitech",
  "Secretlab",
  "HyperWave",
  "GBGH Builds",
];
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
    name: "PlayStation 5 Slim",
    category: "consoles-handhelds",
    subcategory: "Home Consoles",
    brand: "Sony",
    image: "ps5-slim.webp",
    description: "Slimmer PS5 with 1TB storage and fast loading.",
    specs: { platform: "PS5", storage_gb: 1000 },
    variants: [
      {
        sku: "PS5-SLIM-DISC",
        name: "Disc Edition",
        price: 1_150_000,
        stock: 8,
        options: { Edition: "Disc" },
      },
      {
        sku: "PS5-SLIM-DIGITAL",
        name: "Digital Edition",
        price: 1_000_000,
        stock: 5,
        options: { Edition: "Digital" },
      },
    ],
  },
  {
    name: "Nintendo Switch OLED",
    category: "consoles-handhelds",
    subcategory: "Handhelds",
    brand: "Nintendo",
    image: "switch-oled.webp",
    description: "Play at home or on the go with a vivid 7-inch OLED screen.",
    specs: { platform: "Nintendo Switch", storage_gb: 64 },
    variants: [
      {
        sku: "SWITCH-OLED-NEON",
        name: "Neon Blue/Red",
        price: 520_000,
        stock: 6,
        options: { Colour: "Neon Blue/Red" },
      },
      {
        sku: "SWITCH-OLED-WHITE",
        name: "White",
        price: 520_000,
        stock: 4,
        options: { Colour: "White" },
      },
    ],
  },
  {
    name: "Astral Rift",
    category: "video-games",
    subcategory: "PlayStation Games",
    image: "astral-rift.webp",
    description: "Step through the rift in this open-world space adventure.",
    specs: { platform: "PS5", genre: "Action Adventure", age_rating: "Teen" },
    variants: [
      {
        sku: "GAME-ASTRAL-RIFT-PS5",
        name: "Standard Edition",
        price: 85_000,
        stock: 20,
      },
    ],
  },
  {
    name: "DualSense Wireless Controller",
    category: "controllers",
    subcategory: "Console Controllers",
    brand: "Sony",
    image: "dualsense-white.webp",
    description: "Haptic feedback and adaptive triggers for PS5.",
    specs: { compatible_platforms: ["PS5", "PC"], connection: "Wireless" },
    variants: [
      {
        sku: "DS-WHITE",
        name: "White",
        price: 120_000,
        stock: 15,
        options: { Colour: "White" },
      },
      {
        sku: "DS-BLACK",
        name: "Midnight Black",
        price: 120_000,
        stock: 3,
        options: { Colour: "Midnight Black" },
      }, // low stock
      {
        sku: "DS-RED",
        name: "Cosmic Red",
        price: 125_000,
        stock: 0,
        options: { Colour: "Cosmic Red" },
      }, // out of stock
    ],
  },
  {
    name: "Vanguard Gaming PC",
    category: "gaming-pcs-components",
    subcategory: "Prebuilt PCs",
    brand: "GBGH Builds",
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
  {
    name: "ASUS Dual GeForce RTX 4070 Super",
    category: "gaming-pcs-components",
    subcategory: "Graphics Cards",
    brand: "ASUS",
    description: "Compact dual-fan RTX 4070 Super with 12GB GDDR6X.",
    specs: { vram_gb: 12, gpu_length_mm: 267, tdp_w: 220 },
    variants: [
      {
        sku: "GPU-ASUS-4070S-DUAL",
        name: "Standard",
        price: 1_250_000,
        stock: 6,
      },
    ],
  },
  {
    name: "Nova Wireless Gaming Headset",
    category: "gaming-peripherals",
    subcategory: "Headsets",
    brand: "HyperWave",
    image: "nova-headset.webp",
    description:
      "Lightweight wireless headset with a detachable mic and 40-hour battery.",
    specs: {
      connection: "Wireless",
      compatible_platforms: ["PS5", "PC", "Nintendo Switch"],
    },
    variants: [
      {
        sku: "HS-NOVA-WHITE",
        name: "Frost White",
        price: 145_000,
        stock: 9,
        options: { Colour: "Frost White" },
      },
    ],
  },
  {
    name: 'ROG Swift 27" OLED Gaming Monitor',
    category: "gaming-peripherals",
    subcategory: "Monitors",
    brand: "ASUS",
    description: "27-inch 1440p OLED at 240Hz.",
    specs: {
      refresh_rate_hz: 240,
      resolution: "2560 x 1440",
      panel_type: "OLED",
      screen_size_in: 27,
    },
    variants: [
      { sku: "MON-ROG-27-OLED", name: "Standard", price: 780_000, stock: 5 },
    ],
  },
  {
    name: "Secretlab Titan Evo Gaming Chair",
    category: "gaming-accessories",
    subcategory: "Chairs",
    brand: "Secretlab",
    description: "Ergonomic chair with built-in lumbar support.",
    specs: { max_load_kg: 130, material: "Hybrid leatherette" },
    variants: [
      {
        sku: "CHAIR-TITAN-BLACK",
        name: "Black",
        price: 520_000,
        stock: 7,
        options: { Colour: "Black" },
      },
      {
        sku: "CHAIR-TITAN-WHITE",
        name: "Frost White",
        price: 540_000,
        stock: 2,
        options: { Colour: "Frost White" },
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
      'TRUNCATE categories, brands, option_types, attributes, collections, currencies, delivery_zones, discounts, orders RESTART IDENTITY CASCADE',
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

    const productIds: number[] = [];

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
      productIds.push(product.id);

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

    // A "Featured" collection for the homepage
    const featured = await insert(client, "collections", {
      name: "Featured",
      slug: "featured",
    });
    for (const [i, productId] of [
      productIds[0],
      productIds[3],
      productIds[6],
    ].entries()) {
      await insert(client, "collection_products", {
        collection_id: featured.id,
        product_id: productId,
        display_order: i,
      });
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
