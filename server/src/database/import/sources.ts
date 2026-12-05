// Small clients for Icecat (hardware) and RAWG (games).
// These only fetch and tidy up data. Saving it is run.ts's job.

export const wait = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

const toHttps = (url: string) => url.replace(/^http:\/\//, "https://");

// ---------- Icecat ----------

export type IcecatProduct = {
  title: string;
  description: string;
  images: string[];
};

type IcecatResponse = {
  msg?: string;
  Message?: string;
  data?: {
    GeneralInfo?: {
      Title?: string;
      Description?: { LongDesc?: string };
      SummaryDescription?: { LongSummaryDescription?: string };
    };
    Image?: { HighPic?: string; Pic500x500?: string };
    Gallery?: { Pic?: string; Pic500x500?: string }[];
  };
};

export async function fetchIcecat(
  brand: string,
  code: string,
): Promise<IcecatProduct> {
  const { ICECAT_USERNAME, ICECAT_API_TOKEN, ICECAT_CONTENT_TOKEN } =
    process.env;
  if (!ICECAT_USERNAME || !ICECAT_API_TOKEN) {
    throw new Error("ICECAT_USERNAME or ICECAT_API_TOKEN is missing from .env");
  }

  const url = new URL("https://live.icecat.biz/api");
  url.searchParams.set("lang", "en");
  url.searchParams.set("shopname", ICECAT_USERNAME);
  url.searchParams.set("Brand", brand);
  url.searchParams.set("ProductCode", code);
  url.searchParams.set("content", "");

  const headers: Record<string, string> = { "api-token": ICECAT_API_TOKEN };
  if (ICECAT_CONTENT_TOKEN) headers["content-token"] = ICECAT_CONTENT_TOKEN;

  const res = await fetch(url, { headers });
  const body = (await res.json()) as IcecatResponse;
  const info = body.data?.GeneralInfo;
  if (!res.ok || !info?.Title) {
    throw new Error(
      `${res.status} ${body.Message ?? body.msg ?? "no product data"}`,
    );
  }

  // Main photo first, then the gallery. The Set removes repeats, and six photos is plenty.
  // 500px versions: plenty for cards and the product page, and a fraction of the size of the originals.
  const urls = [
    body.data?.Image?.Pic500x500 ?? body.data?.Image?.HighPic,
    ...(body.data?.Gallery ?? []).map((g) => g.Pic500x500 ?? g.Pic),
  ];
  const images = [
    ...new Set(urls.filter((u): u is string => Boolean(u)).map(toHttps)),
  ].slice(0, 6);

  // Icecat's long description is HTML. We store plain text and let the frontend format it.
  const description = info.Description?.LongDesc
    ? htmlToText(info.Description.LongDesc)
    : (info.SummaryDescription?.LongSummaryDescription ?? "");

  return { title: info.Title, description, images };
}

function htmlToText(html: string) {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|li|ul)>/gi, "\n")
    .replace(/<li>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&") // last, so "&amp;lt;" doesn't turn into "<"
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
}

// ---------- RAWG ----------

export type RawgGame = {
  id: number;
  name: string;
  released: Date | null;
  tba: boolean; // RAWG's "announced but not out" flag
  description: string;
  images: string[];
  genre: string | null;
  ageRating: string | null;
};

type RawgListItem = {
  id: number;
  name: string;
  released: string | null;
  tba?: boolean;
  background_image: string | null;
  short_screenshots?: { image: string }[];
  genres?: { name: string }[];
  esrb_rating?: { name: string } | null;
};

export async function fetchRawgGame(
  title: string,
  year?: number,
): Promise<RawgGame> {
  const key = process.env.RAWG_API_KEY;
  if (!key) throw new Error("RAWG_API_KEY is missing from .env");

  const searchUrl = new URL("https://api.rawg.io/api/games");
  searchUrl.searchParams.set("key", key);
  searchUrl.searchParams.set("search", title);
  searchUrl.searchParams.set("search_precise", "true");
  searchUrl.searchParams.set("page_size", "5");
  const { results } = await getJson<{ results: RawgListItem[] }>(searchUrl);

  // RAWG sometimes ranks a DLC or an older edition first, so look for an exact name match
  // before settling for the top result.
  // Best match first: same name AND same year, then same name, then whatever RAWG ranked top.
  const wanted = simplify(title);
  const sameName = results.filter((g) => simplify(g.name) === wanted);
  const game =
    sameName.find((g) => year && g.released?.startsWith(String(year))) ??
    sameName[0] ??
    results[0];
  if (!game) throw new Error("no RAWG match");
  // If i said which year, a different year means RAWG doesn't have the game we meant. Refuse rather than guess.
  if (year && !game.released?.startsWith(String(year))) {
    throw new Error(
      `no ${year} release found (closest: "${game.name}", ${game.released ?? "no date"})`,
    );
  }
    // A listing with no picture looks broken, so skip until RAWG has artwork for it.
  if (!game.background_image) throw new Error(`no images on RAWG yet ("${game.name}")`);

  // The search results don't include the description, so that needs a second request.
  await wait(250);
  const detailUrl = new URL(`https://api.rawg.io/api/games/${game.id}`);
  detailUrl.searchParams.set("key", key);
  const detail = await getJson<{ description_raw?: string }>(detailUrl);

  const images = [
    game.background_image,
    ...(game.short_screenshots ?? []).map((s) => s.image),
  ].filter((u): u is string => Boolean(u));

  return {
    id: game.id,
    name: game.name,
    released: game.released ? new Date(game.released) : null,
    tba: game.tba ?? false,
    description: firstParagraphs(detail.description_raw ?? "", 1200),
    images: [...new Set(images)].slice(0, 5).map(resizeRawg),
    genre: game.genres?.[0]?.name ?? null,
    ageRating: game.esrb_rating?.name ?? null,
  };
}

async function getJson<T>(url: URL): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`RAWG replied ${res.status}`);
  return (await res.json()) as T;
}

// "Ghost of Yōtei" and "ghost of yotei" should count as the same name.
const simplify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[^a-z0-9]/g, "");

// RAWG serves full-size screenshots (often 4K). Asking for a 1280px version saves a lot of bandwidth.
const resizeRawg = (url: string) =>
  url.replace("media.rawg.io/media/", "media.rawg.io/media/resize/640/-/");

// Some RAWG descriptions run to essays. Keep whole paragraphs until we pass about 1,200 characters.
function firstParagraphs(text: string, max: number) {
  const kept: string[] = [];
  let length = 0;
  for (const para of text
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)) {
    if (kept.length && length + para.length > max) break;
    kept.push(para);
    length += para.length;
  }
  return kept.join("\n\n");
}
