// Checks that the API keys work and which hardware brands Open Icecat gives us.
// Read-only: nothing is written to the database.

const {
  RAWG_API_KEY,
  ICECAT_USERNAME,
  ICECAT_API_TOKEN,
  ICECAT_CONTENT_TOKEN,
} = process.env;

// ---------- RAWG ----------
// RAWG platform ids: 187 = PS5, 186 = Xbox Series X|S, 7 = Switch, 4 = PC
type RawgGame = {
  name: string;
  released: string | null;
  background_image: string | null;
};

async function checkRawg() {
  console.log("\n=== RAWG ===");
  if (!RAWG_API_KEY) return console.log("❌ RAWG_API_KEY is missing from .env");

  const url = new URL("https://api.rawg.io/api/games");
  url.searchParams.set("key", RAWG_API_KEY);
  url.searchParams.set("platforms", "187");
  url.searchParams.set("ordering", "-added"); // most popular first
  url.searchParams.set("page_size", "5");

  const res = await fetch(url);
  if (!res.ok)
    return console.log(`❌ RAWG replied ${res.status}: ${await res.text()}`);

  const body = (await res.json()) as { count: number; results: RawgGame[] };
  console.log(`✅ Key works. ${body.count} PS5 games available. Top 5:`);
  for (const g of body.results) {
    console.log(
      `   ${g.name} (${g.released ?? "no date"}) image: ${g.background_image ? "yes" : "NO"}`,
    );
  }
}

// ---------- ICECAT ----------
// One real product per brand. Brand + manufacturer product code is how Icecat looks things up.
const ICECAT_SAMPLES = [
  { brand: "Kingston", code: "KF552C40BBK2-32", label: "FURY Beast DDR5 RAM" },
  {
    brand: "Western Digital",
    code: "WDS100T2X0E",
    label: "WD_BLACK SN850X SSD",
  },
  {
    brand: "Gigabyte",
    code: "GV-N407SWF3OC-12GD",
    label: "RTX 4070 SUPER GPU",
  },
  { brand: "LG", code: "27GP850-B", label: "UltraGear monitor" },
  { brand: "JBL", code: "JBLQ810WLBLK", label: "Quantum 810 headset" },
  { brand: "Acer", code: "UM.HX0EE.P01", label: "Nitro monitor" },
  { brand: "Corsair", code: "CA-9011235-EU", label: "HS80 headset" },
  {
    brand: "ASUS",
    code: "DUAL-RTX4070S-O12G",
    label: "Dual RTX 4070 SUPER GPU",
  },
];

type IcecatResponse = {
  msg?: string;
  Message?: string;
  data?: {
    GeneralInfo?: { Title?: string };
    Image?: { HighPic?: string };
    Gallery?: unknown[];
  };
};

async function checkIcecat() {
  console.log("\n=== ICECAT ===");
  if (!ICECAT_USERNAME || !ICECAT_API_TOKEN) {
    return console.log(
      "❌ ICECAT_USERNAME or ICECAT_API_TOKEN is missing from .env",
    );
  }

  for (const s of ICECAT_SAMPLES) {
    const url = new URL("https://live.icecat.biz/api");
    url.searchParams.set("lang", "en");
    url.searchParams.set("shopname", ICECAT_USERNAME);
    url.searchParams.set("Brand", s.brand);
    url.searchParams.set("ProductCode", s.code);
    url.searchParams.set("content", ""); // empty = return everything we're allowed

    const headers: Record<string, string> = { "api-token": ICECAT_API_TOKEN };
    if (ICECAT_CONTENT_TOKEN) headers["content-token"] = ICECAT_CONTENT_TOKEN;

    try {
      const res = await fetch(url, { headers });
      const body = (await res.json()) as IcecatResponse;
      const info = body.data?.GeneralInfo;

      if (res.ok && info) {
        const img = body.data?.Image?.HighPic ? "yes" : "NO";
        const gallery = body.data?.Gallery?.length ?? 0;
        console.log(
          `✅ ${s.brand.padEnd(11)} ${s.label}: "${info.Title}" image: ${img}, gallery: ${gallery}`,
        );
      } else {
        // The message tells us WHY: "not present" = wrong code, "access" = brand not in Open Icecat
        console.log(
          `❌ ${s.brand.padEnd(11)} ${s.label}: ${res.status} ${body.Message ?? body.msg ?? "no message"}`,
        );
      }
    } catch (err) {
      console.log(
        `❌ ${s.brand.padEnd(11)} ${s.label}: request failed (${(err as Error).message})`,
      );
    }

    await new Promise((r) => setTimeout(r, 300)); // be polite: don't hammer the API
  }
}

await checkRawg();
await checkIcecat();
console.log("\nDone.");

export {};
