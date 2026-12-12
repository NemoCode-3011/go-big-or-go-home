// The products i import. Icecat/RAWG supply titles, descriptions and photos;
// we supply prices, specs and where each product lives in our catalogue.

export type AttrValue = string | number | string[];

export type HardwareItem = {
  name: string;
  brand: string;
  subcategory: string;
  priceUsd: number;
  attributes: Record<string, AttrValue>;
  variants?: { name: string; priceUsd: number }[];
  variantOption?: "Edition" | "Colour"; // what the variants differ by, if there are several
} & (
  | { source: "icecat"; icecat: { brand: string; code: string } }
  | { source: "manual"; description: string; images: string[] }
);

export const HARDWARE: HardwareItem[] = [
  // ---------- Consoles ----------
  {
    source: "icecat",
    icecat: { brand: "Sony", code: "CFI-1015A" },
    name: "PlayStation 5",
    brand: "Sony",
    subcategory: "home-consoles",
    priceUsd: 499,
    attributes: { platform: "PS5", storage_gb: 825, output_resolution: "3840 x 2160", output_refresh_hz: 120 },
    variantOption: "Edition",
    variants: [
      { name: "Disc Edition", priceUsd: 499 },
      { name: "Digital Edition", priceUsd: 449 },
    ],
  },
  {
    source: "icecat",
    icecat: { brand: "Nintendo", code: "HEG-S-KAAAA" },
    name: "Nintendo Switch OLED",
    brand: "Nintendo",
    subcategory: "home-consoles",
    priceUsd: 349,
    attributes: {
      platform: "Nintendo Switch",
      storage_gb: 64,
      screen_size_in: 7,
      panel_type: "OLED",
      output_resolution: "1920 x 1080", // to a TV, through the dock
      output_refresh_hz: 60,
    },
  },

  // ---------- Handhelds ----------
  {
    source: "icecat",
    icecat: { brand: "Nintendo", code: "HDH-S-BAZAA" },
    name: "Nintendo Switch Lite (Blue)",
    brand: "Nintendo",
    subcategory: "handhelds",
    priceUsd: 199,
    attributes: {
      platform: "Nintendo Switch",
      storage_gb: 32,
      screen_size_in: 5.5,
    },
  },
  {
    source: "icecat",
    icecat: { brand: "ASUS", code: "RC72LA-ALLYX.Z1X" },
    name: "ASUS ROG Ally X",
    brand: "ASUS",
    subcategory: "handhelds",
    priceUsd: 799,
    attributes: {
      platform: "PC",
      cpu_model: "AMD Ryzen Z1 Extreme",
      ram_gb: 24,
      storage_gb: 1000,
      screen_size_in: 7,
      resolution: "1920 x 1080",
      refresh_rate_hz: 120,
    },
  },
  {
    source: "icecat",
    icecat: { brand: "ASUS", code: "90NV00H2-M003U0" },
    name: "ASUS ROG Xbox Ally X",
    brand: "ASUS",
    subcategory: "handhelds",
    priceUsd: 999.99,
    attributes: {
      platform: "PC",
      cpu_model: "AMD Ryzen AI Z2 Extreme",
      ram_gb: 24,
      storage_gb: 1000,
      screen_size_in: 7,
      resolution: "1920 x 1080",
      refresh_rate_hz: 120,
    },
  },

  // ---------- Controllers ----------
  {
    source: "icecat",
    icecat: { brand: "Sony", code: "CFI-ZCT1W" },
    name: "DualSense Wireless Controller",
    brand: "Sony",
    subcategory: "console-controllers",
    priceUsd: 74.99,
    attributes: {
      compatible_platforms: ["PS5", "PC"],
      connection: "Wireless (Bluetooth), USB-C",
    },
  },
  {
    source: "icecat",
    icecat: { brand: "Nintendo", code: "HAC-A-FSSKA" },
    name: "Nintendo Switch Pro Controller",
    brand: "Nintendo",
    subcategory: "console-controllers",
    priceUsd: 69.99,
    attributes: {
      compatible_platforms: ["Nintendo Switch", "Nintendo Switch 2"],
      connection: "Wireless (Bluetooth), USB-C",
    },
  },
  {
    source: "icecat",
    icecat: { brand: "Nintendo", code: "HAC-A-JAEAA" },
    name: "Joy-Con Pair (Zelda: Skyward Sword Edition)",
    brand: "Nintendo",
    subcategory: "console-controllers",
    priceUsd: 79.99,
    attributes: {
      compatible_platforms: ["Nintendo Switch"],
      connection: "Wireless (Bluetooth)",
    },
  },

  // ---------- Accessories ----------
  {
    source: "icecat",
    icecat: { brand: "Sony", code: "CFI-ZDS1" },
    name: "DualSense Charging Station",
    brand: "Sony",
    subcategory: "cables-and-chargers",
    priceUsd: 29.99,
    attributes: { compatible_platforms: ["PS5"] },
  },

  // ---------- Headsets ----------
  {
    source: "icecat",
    icecat: { brand: "HyperX", code: "4P5M0AA" },
    name: "HyperX Cloud II",
    brand: "HyperX",
    subcategory: "headsets",
    priceUsd: 99.99,
    attributes: {
      connection: "Wired (USB, 3.5mm)",
      compatible_platforms: ["PC", "PS5", "Xbox", "Nintendo Switch"],
    },
  },
  {
    source: "icecat",
    icecat: { brand: "HyperX", code: "727A8AA" },
    name: "HyperX Cloud III",
    brand: "HyperX",
    subcategory: "headsets",
    priceUsd: 99.99,
    attributes: {
      connection: "Wired (USB-C, USB-A, 3.5mm)",
      compatible_platforms: ["PC", "PS5", "Xbox", "Nintendo Switch"],
    },
  },
  {
    source: "icecat",
    icecat: { brand: "HyperX", code: "4P5D4AA" },
    name: "HyperX Cloud Alpha Wireless",
    brand: "HyperX",
    subcategory: "headsets",
    priceUsd: 199.99,
    attributes: {
      connection: "Wireless (2.4 GHz)",
      compatible_platforms: ["PC", "PS5"],
    },
  },
  {
    source: "icecat",
    icecat: { brand: "JBL", code: "JBLQ810WLBLK" },
    name: "JBL Quantum 810 Wireless",
    brand: "JBL",
    subcategory: "headsets",
    priceUsd: 179.99,
    attributes: {
      connection: "Wireless (2.4 GHz, Bluetooth)",
      compatible_platforms: ["PC", "PS5", "Nintendo Switch"],
    },
  },
  {
    source: "icecat",
    icecat: { brand: "JBL", code: "JBLQ910WLBLK" },
    name: "JBL Quantum 910 Wireless",
    brand: "JBL",
    subcategory: "headsets",
    priceUsd: 249.99,
    attributes: {
      connection: "Wireless (2.4 GHz, Bluetooth)",
      compatible_platforms: ["PC", "PS5", "Nintendo Switch"],
    },
  },
  {
    source: "icecat",
    icecat: { brand: "JBL", code: "JBLQUANTUM100BLK" },
    name: "JBL Quantum 100",
    brand: "JBL",
    subcategory: "headsets",
    priceUsd: 39.99,
    attributes: {
      connection: "Wired (3.5mm)",
      compatible_platforms: ["PC", "PS5", "Xbox", "Nintendo Switch"],
    },
  },
  {
    source: "icecat",
    icecat: { brand: "ASUS", code: "ROG DELTA S" },
    name: "ASUS ROG Delta S",
    brand: "ASUS",
    subcategory: "headsets",
    priceUsd: 199,
    attributes: {
      connection: "Wired (USB-C)",
      compatible_platforms: ["PC", "PS5", "Nintendo Switch"],
    },
  },

  // ---------- Keyboards & mice ----------
  {
    source: "icecat",
    icecat: { brand: "HyperX", code: "4P5P3AA" },
    name: "HyperX Alloy Origins Core",
    brand: "HyperX",
    subcategory: "keyboards",
    priceUsd: 89.99,
    attributes: { connection: "Wired (USB-C)", compatible_platforms: ["PC"] },
  },
  {
    source: "icecat",
    icecat: { brand: "ASUS", code: "90MP0240-BKDA00" },
    name: "ASUS ROG Strix Scope RX",
    brand: "ASUS",
    subcategory: "keyboards",
    priceUsd: 119.99,
    attributes: { connection: "Wired (USB)", compatible_platforms: ["PC"] },
  },

  // ---------- Monitors ----------
  {
    source: "icecat",
    icecat: { brand: "Samsung", code: "LC27G75TQSUXEN" },
    name: 'Samsung Odyssey G7 27"',
    brand: "Samsung",
    subcategory: "monitors",
    priceUsd: 449,
    attributes: {
      screen_size_in: 26.5,
      resolution: "2560 x 1440",
      refresh_rate_hz: 240,
      panel_type: "VA",
    },
  },
  {
    source: "icecat",
    icecat: { brand: "Samsung", code: "LS32DG802SUXEN" },
    name: 'Samsung Odyssey OLED G8 32"',
    brand: "Samsung",
    subcategory: "monitors",
    priceUsd: 1099,
    attributes: {
      screen_size_in: 32,
      resolution: "3840 x 2160",
      refresh_rate_hz: 240,
      panel_type: "QD-OLED",
    },
  },
  {
    source: "icecat",
    icecat: { brand: "LG", code: "27GP850-B" },
    name: "LG UltraGear 27GP850",
    brand: "LG",
    subcategory: "monitors",
    priceUsd: 379,
    attributes: {
      screen_size_in: 27,
      resolution: "2560 x 1440",
      refresh_rate_hz: 180,
      panel_type: "Nano IPS",
    },
  },
  {
    source: "icecat",
    icecat: { brand: "LG", code: "27GR95QE-B" },
    name: "LG UltraGear 27GR95QE OLED",
    brand: "LG",
    subcategory: "monitors",
    priceUsd: 799,
    attributes: {
      screen_size_in: 27,
      resolution: "2560 x 1440",
      refresh_rate_hz: 240,
      panel_type: "OLED",
    },
  },
  {
    source: "icecat",
    icecat: { brand: "ASUS", code: "PG27AQDM" },
    name: "ASUS ROG Swift OLED PG27AQDM",
    brand: "ASUS",
    subcategory: "monitors",
    priceUsd: 899,
    attributes: {
      screen_size_in: 26.5,
      resolution: "2560 x 1440",
      refresh_rate_hz: 240,
      panel_type: "OLED",
    },
  },
  {
    source: "icecat",
    icecat: { brand: "ASUS", code: "VG27AQ" },
    name: "ASUS TUF Gaming VG27AQ",
    brand: "ASUS",
    subcategory: "monitors",
    priceUsd: 299,
    attributes: {
      screen_size_in: 27,
      resolution: "2560 x 1440",
      refresh_rate_hz: 165,
      panel_type: "IPS",
    },
  },
  {
    source: "icecat",
    icecat: { brand: "Acer", code: "UM.HX0EE.P01" },
    name: "Acer Predator X27 P",
    brand: "Acer",
    subcategory: "monitors",
    priceUsd: 899,
    attributes: {
      screen_size_in: 27,
      resolution: "3840 x 2160",
      refresh_rate_hz: 160,
      panel_type: "IPS",
    },
  },

  // ---------- Graphics cards ----------
  {
    source: "icecat",
    icecat: { brand: "ASUS", code: "DUAL-RTX5060TI-O16G" },
    name: "ASUS Dual GeForce RTX 5060 Ti OC 16GB",
    brand: "ASUS",
    subcategory: "graphics-cards",
    priceUsd: 449,
    attributes: {
      gpu_model: "NVIDIA GeForce RTX 5060 Ti",
      vram_gb: 16,
      gpu_length_mm: 229,
      tdp_w: 180,
    },
  },
  {
    source: "icecat",
    icecat: { brand: "ASUS", code: "PRIME-RTX5070-O12G" },
    name: "ASUS Prime GeForce RTX 5070 OC 12GB",
    brand: "ASUS",
    subcategory: "graphics-cards",
    priceUsd: 579,
    attributes: {
      gpu_model: "NVIDIA GeForce RTX 5070",
      vram_gb: 12,
      gpu_length_mm: 304,
      tdp_w: 250,
    },
  },
  {
    source: "icecat",
    icecat: { brand: "Gigabyte", code: "GV-N5070WF3OC-12GD" },
    name: "Gigabyte GeForce RTX 5070 WINDFORCE OC 12GB",
    brand: "Gigabyte",
    subcategory: "graphics-cards",
    priceUsd: 569,
    attributes: {
      gpu_model: "NVIDIA GeForce RTX 5070",
      vram_gb: 12,
      gpu_length_mm: 261,
      tdp_w: 250,
    },
  },
  {
    source: "icecat",
    icecat: { brand: "ASUS", code: "TUF-RTX5080-O16G-GAMING" },
    name: "ASUS TUF Gaming GeForce RTX 5080 OC 16GB",
    brand: "ASUS",
    subcategory: "graphics-cards",
    priceUsd: 1199,
    attributes: {
      gpu_model: "NVIDIA GeForce RTX 5080",
      vram_gb: 16,
      gpu_length_mm: 348,
      tdp_w: 360,
    },
  },
  {
    source: "icecat",
    icecat: { brand: "ASUS", code: "DUAL-RTX4070S-O12G" },
    name: "ASUS Dual GeForce RTX 4070 SUPER OC 12GB",
    brand: "ASUS",
    subcategory: "graphics-cards",
    priceUsd: 599,
    attributes: {
      gpu_model: "NVIDIA GeForce RTX 4070 SUPER",
      vram_gb: 12,
      gpu_length_mm: 267,
      tdp_w: 220,
    },
  },
  {
    source: "icecat",
    icecat: { brand: "Gigabyte", code: "GV-N407SWF3OC-12GD" },
    name: "Gigabyte GeForce RTX 4070 SUPER WINDFORCE OC 12GB",
    brand: "Gigabyte",
    subcategory: "graphics-cards",
    priceUsd: 589,
    attributes: {
      gpu_model: "NVIDIA GeForce RTX 4070 SUPER",
      vram_gb: 12,
      gpu_length_mm: 261,
      tdp_w: 220,
    },
  },

  // ---------- Processors ----------
  // AMD, Intel, NZXT and Corsair aren't in Icecat's free tier, so these five are entered by hand.
  // tdp_w here is the most the chip draws at stock (AMD's PPT, Intel's Maximum Turbo Power),
  // so the builder sizes the power supply for the worst case, not the label on the box.
  {
    source: "manual",
    name: "AMD Ryzen 7 7800X3D",
    brand: "AMD",
    subcategory: "processors",
    priceUsd: 449,
    description:
      "An 8-core, 16-thread AM5 processor with AMD 3D V-Cache (96 MB of L3 cache), built for gaming. Boosts up to 5.0 GHz. Cooler not included.",
    images:["/products/ryzen-7800x3d.webp"],// Icecat doesn't cover this brand for free: add a photo later
    attributes: { cpu_model: "AMD Ryzen 7 7800X3D", socket: "AM5", tdp_w: 162 },
  },
  {
    source: "manual",
    name: "AMD Ryzen 7 9700X",
    brand: "AMD",
    subcategory: "processors",
    priceUsd: 359,
    description:
      "An 8-core, 16-thread Zen 5 processor for AM5 boards, boosting up to 5.5 GHz at a 65 W TDP. Cooler not included.",
   images: ["/products/ryzen-9700x.webp"], // Icecat doesn't cover this brand for free: add a photo later
    attributes: { cpu_model: "AMD Ryzen 7 9700X", socket: "AM5", tdp_w: 88 },
  },
  {
    source: "manual",
    name: "Intel Core i5-14600K",
    brand: "Intel",
    subcategory: "processors",
    priceUsd: 319,
    description:
      "A 14-core (6 performance + 8 efficient), 20-thread processor for LGA 1700 boards, boosting up to 5.3 GHz. Fits Intel 600- and 700-series motherboards, not AM5. Cooler not included.",
    images: ["/products/core-i5-14600k.webp"], // Icecat doesn't cover this brand for free: add a photo later
    attributes: { cpu_model: "Intel Core i5-14600K", socket: "LGA1700", tdp_w: 181 },
  },

  // ---------- Motherboards, power, cases ----------
  {
    source: "icecat",
    icecat: { brand: "ASUS", code: "ROG STRIX B650-A GAMING WIFI" },
    name: "ASUS ROG Strix B650-A Gaming WiFi",
    brand: "ASUS",
    subcategory: "motherboards",
    priceUsd: 229,
    attributes: { connection: "Wi-Fi 6E, Bluetooth 5.3", socket: "AM5", memory_type: "DDR5" },
  },
  {
    source: "icecat",
    icecat: { brand: "Gigabyte", code: "B650 AORUS ELITE AX" },
    name: "Gigabyte B650 AORUS ELITE AX",
    brand: "Gigabyte",
    subcategory: "motherboards",
    priceUsd: 199,
    attributes: { connection: "Wi-Fi 6E, Bluetooth 5.3", socket: "AM5", memory_type: "DDR5" },
  },
  {
    source: "icecat",
    icecat: { brand: "ASUS", code: "ROG-STRIX-850G" },
    name: "ASUS ROG Strix 850W Gold",
    brand: "ASUS",
    subcategory: "power-supplies",
    priceUsd: 159,
    attributes: { psu_wattage_w: 850 },
  },
  {
    source: "icecat",
    icecat: { brand: "Gigabyte", code: "GP-UD850GM" },
    name: "Gigabyte UD850GM 850W Gold",
    brand: "Gigabyte",
    subcategory: "power-supplies",
    priceUsd: 109,
    attributes: { psu_wattage_w: 850 },
  },

  {
    source: "manual",
    name: "NZXT H5 Flow (Black)",
    brand: "NZXT",
    subcategory: "cases",
    priceUsd: 94.99,
    description:
      "A compact ATX mid-tower with a perforated front panel for airflow. Fits graphics cards up to 365 mm long and CPU coolers up to 165 mm tall.",
    images: ["/products/nzxt-h5-flow.webp"], // Icecat doesn't cover this brand for free: add a photo later
    attributes: { max_gpu_length_mm: 365 },
  },
  {
    source: "manual",
    name: "Corsair 4000D Airflow (White)",
    brand: "Corsair",
    subcategory: "cases",
    priceUsd: 104.99,
    description:
      "An ATX mid-tower with a high-airflow steel front panel, two 120 mm fans and RapidRoute cable management. Fits graphics cards up to 360 mm long and CPU coolers up to 170 mm tall.",
   images: ["/products/corsair-4000d-white.webp"],// Icecat doesn't cover this brand for free: add a photo later
    attributes: { max_gpu_length_mm: 360 },
  },

  // ---------- Memory & storage ----------
  {
    source: "icecat",
    icecat: { brand: "Kingston", code: "KF552C40BBK2-32" },
    name: "Kingston FURY Beast 32GB DDR5-5200 (2 x 16GB)",
    brand: "Kingston",
    subcategory: "memory",
    priceUsd: 109.99,
    attributes: { ram_gb: 32, memory_type: "DDR5" },
  },
  {
    source: "icecat",
    icecat: { brand: "Samsung", code: "MZ-V9P1T0BW" },
    name: "Samsung 990 PRO 1TB NVMe SSD",
    brand: "Samsung",
    subcategory: "storage",
    priceUsd: 109.99,
    attributes: { storage_gb: 1000, compatible_platforms: ["PC"] },
  },
  {
    source: "icecat",
    icecat: { brand: "Samsung", code: "MZ-V9P2T0GW" },
    name: "Samsung 990 PRO 2TB NVMe SSD with Heatsink",
    brand: "Samsung",
    subcategory: "storage",
    priceUsd: 199.99,
    attributes: { storage_gb: 2000, compatible_platforms: ["PC", "PS5"] },
  },
  {
    source: "icecat",
    icecat: { brand: "Kingston", code: "SFYRS/1000G" },
    name: "Kingston FURY Renegade 1TB NVMe SSD",
    brand: "Kingston",
    subcategory: "storage",
    priceUsd: 99.99,
    attributes: { storage_gb: 1000, compatible_platforms: ["PC"] },
  },
  {
    source: "icecat",
    icecat: { brand: "Kingston", code: "SFYRDK/2000G" },
    name: "Kingston FURY Renegade 2TB NVMe SSD with Heatsink",
    brand: "Kingston",
    subcategory: "storage",
    priceUsd: 179.99,
    attributes: { storage_gb: 2000, compatible_platforms: ["PC", "PS5"] },
  },

  // ---------- House brand (entered by hand, images generated later) ----------
  {
    source: "manual",
    name: "GBGH Apex Gaming Chair",
    brand: "GBGH Builds",
    subcategory: "chairs",
    priceUsd: 299,
    description:
      "A high-back gaming chair with cold-cure foam, 4D armrests and a magnetic memory-foam head pillow. Reclines to 165° and is built on a steel frame for long sessions.",
    images: ["/products/chair-apex.webp"],
    attributes: { material: "PU leather", max_load_kg: 130 },
    variants: [
      { name: "Black", priceUsd: 299 },
      { name: "Frost White", priceUsd: 299 },
    ],
    variantOption: "Colour",
  },
  {
    source: "manual",
    name: "GBGH Breeze Fabric Chair",
    brand: "GBGH Builds",
    subcategory: "chairs",
    priceUsd: 349,
    description:
      "A breathable fabric gaming chair made for hot rooms: soft-weave upholstery, integrated adjustable lumbar support and a 4-way recline. Wide seat, steel frame.",
    images: ["/products/chair-breeze.webp"],
    attributes: { material: "Fabric", max_load_kg: 150 },
  },
];

// ---------- Games (RAWG) ----------
// One listing per platform family, e.g. "Battlefield 6 (PS5)" and "Battlefield 6 (Xbox Series X|S)".
export const PLATFORMS = {
  ps5: { label: "PS5", subcategory: "playstation-games", rawgId: 187 },
  xbox: { label: "Xbox Series X|S", subcategory: "xbox-games", rawgId: 186 },
  switch: {
    label: "Nintendo Switch",
    subcategory: "nintendo-games",
    rawgId: 7,
  },
  switch2: {
    label: "Nintendo Switch 2",
    subcategory: "nintendo-games",
    rawgId: null,
  }, // too new for a reliable RAWG platform id
} as const;

export type PlatformKey = keyof typeof PLATFORMS;

export const GAMES: { title: string; platforms: PlatformKey[]; year?: number }[] = [
    // 2026 releases. Anything RAWG says isn't out yet gets skipped automatically.
  { title: 'Grand Theft Auto VI', platforms: ['ps5', 'xbox'], year: 2026 },
  { title: 'Resident Evil Requiem', platforms: ['ps5', 'xbox', 'switch2'], year: 2026 },
  { title: "Marvel's Wolverine", platforms: ['ps5'], year: 2026 },
  { title: '007 First Light', platforms: ['ps5', 'xbox', 'switch2'], year: 2026 },
  { title: 'Saros', platforms: ['ps5'], year: 2026 },
  { title: 'Crimson Desert', platforms: ['ps5', 'xbox'], year: 2026 },
  { title: 'Nioh 3', platforms: ['ps5'], year: 2026 },
  { title: 'Forza Horizon 6', platforms: ['xbox'], year: 2026 },
  { title: 'Fable', platforms: ['xbox', 'ps5'], year: 2026 },
  { title: 'Gears of War: E-Day', platforms: ['xbox'], year: 2026 },
  { title: 'EA Sports FC 27', platforms: ['ps5', 'xbox', 'switch2'], year: 2026 },
  { title: 'NBA 2K27', platforms: ['ps5', 'xbox'], year: 2026 },
  { title: 'Pokémon Pokopia', platforms: ['switch2'], year: 2026 },
  { title: 'Mario Tennis Fever', platforms: ['switch2'], year: 2026 },
  { title: "EA Sports FC 26", platforms: ["ps5", "xbox", "switch"] },
  { title: "NBA 2K26", platforms: ["ps5", "xbox"] },
  { title: "Call of Duty: Black Ops 7", platforms: ["ps5", "xbox"] },
  { title: "Battlefield 6", platforms: ["ps5", "xbox"] },
  { title: "Ghost of Yōtei", platforms: ["ps5"] },
  { title: "Marvel's Spider-Man 2", platforms: ["ps5"] },
  { title: "God of War Ragnarök", platforms: ["ps5"] },
  { title: "Death Stranding 2: On the Beach", platforms: ["ps5"] },
  { title: "Astro Bot", platforms: ["ps5"] },
  { title: "Gran Turismo 7", platforms: ["ps5"] },
  { title: "Final Fantasy VII Rebirth", platforms: ["ps5"] },
  { title: "Elden Ring", platforms: ["ps5", "xbox"] },
  { title: "Elden Ring Nightreign", platforms: ["ps5", "xbox"] },
  { title: "Hogwarts Legacy", platforms: ["ps5", "xbox", "switch"] },
  { title: "Red Dead Redemption 2", platforms: ["ps5", "xbox"] },
  { title: "Grand Theft Auto V", platforms: ["ps5", "xbox"] },
  { title: "Cyberpunk 2077", platforms: ["ps5", "xbox", "switch2"] },
  { title: "Assassin's Creed Shadows", platforms: ["ps5", "xbox"] },
  { title: "Monster Hunter Wilds", platforms: ["ps5", "xbox"] },
  { title: "Resident Evil 4", platforms: ["ps5", "xbox"] },
  { title: "Mortal Kombat 1", platforms: ["ps5", "xbox", "switch"] },
  { title: "Tekken 8", platforms: ["ps5", "xbox"] },
  { title: "Street Fighter 6", platforms: ["ps5", "xbox"] },
  { title: "Black Myth: Wukong", platforms: ["ps5"] },
  { title: "Baldur's Gate 3", platforms: ["ps5", "xbox"] },
  { title: "Clair Obscur: Expedition 33", platforms: ["ps5", "xbox"] },
  { title: "Split Fiction", platforms: ["ps5", "xbox", "switch2"] },
  { title: "Kingdom Come: Deliverance II", platforms: ["ps5", "xbox"] },
  { title: "Forza Horizon 5", platforms: ["ps5", "xbox"] },
  { title: "Indiana Jones and the Great Circle", platforms: ["ps5", "xbox"] },
  { title: "Doom: The Dark Ages", platforms: ["ps5", "xbox"] },
  { title: "Starfield", platforms: ["xbox"] },
  { title: "Halo Infinite", platforms: ["xbox"] },
  { title: "Minecraft", platforms: ["ps5", "xbox", "switch"] },
  { title: "Mario Kart World", platforms: ["switch2"] },
  { title: "Donkey Kong Bananza", platforms: ["switch2"] },
  { title: "The Legend of Zelda: Tears of the Kingdom", platforms: ["switch"] },
  { title: "Super Mario Bros. Wonder", platforms: ["switch"] },
  { title: "Mario Kart 8 Deluxe", platforms: ["switch"] },
  { title: "Super Smash Bros. Ultimate", platforms: ["switch"] },
  { title: "Animal Crossing: New Horizons", platforms: ["switch"] },
  { title: "Pokémon Legends: Z-A", platforms: ["switch", "switch2"] },
  { title: "Metroid Prime 4: Beyond", platforms: ["switch", "switch2"] },
  { title: "Hollow Knight: Silksong", platforms: ["ps5", "xbox", "switch"] },
];