import type { Request, Response } from "express";
import {
  findBrandFacets,
  findProductBySlug,
  findProducts,
  findSpecFacets,
  SORTS,
} from "../models/product.model";
import type { SortOption } from "../models/product.model";

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== ""
    ? value.trim()
    : undefined;
}

function wholeNumber(value: unknown): number | undefined {
  const t = text(value);
  if (t === undefined) return undefined;
  const n = Number(t);
  return Number.isInteger(n) && n >= 0 ? n : undefined;
}

// Reads every "spec_<slug>=A|B" from the URL into { slug: ['A', 'B'] }.
// The slug pattern and the caps keep odd or huge URLs from turning into huge queries.
function specFilters(query: Request["query"]) {
  const specs: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(query)) {
    const match = key.match(/^spec_([a-z0-9_]{1,40})$/);
    const raw = text(value);
    if (!match || !raw) continue;
    specs[match[1]] = raw
      .split("|")
      .map((v) => v.trim())
      .filter(Boolean)
      .slice(0, 20);
  }
  return specs;
}

function isSort(value: unknown): value is SortOption {
  return typeof value === "string" && value in SORTS;
}

export async function listProducts(req: Request, res: Response) {
  const q = req.query;
  const minPrice = wholeNumber(q.minPrice); // naira in the URL
  const maxPrice = wholeNumber(q.maxPrice);
  const page = Math.max(wholeNumber(q.page) ?? 1, 1);
  const limit = Math.min(Math.max(wholeNumber(q.limit) ?? 12, 1), 48);

  const search = text(q.q)?.slice(0, 100); // anything longer than 100 characters isn't a real search

  const filters = {
    q: search,
    category: text(q.category),
    subcategory: text(q.subcategory),
    brands: text(q.brand)?.split(","),
    minPriceKobo: minPrice === undefined ? undefined : minPrice * 100,
    maxPriceKobo: maxPrice === undefined ? undefined : maxPrice * 100,
    inStock: q.inStock === "true",
    specs: specFilters(q),
    sort: isSort(q.sort) ? q.sort : search ? "relevance" : "recommended",
    page,
    limit,
  };

  const [{ products, total }, brands, specs] = await Promise.all([
    findProducts(filters),
    findBrandFacets(filters),
    findSpecFacets(filters),
  ]);

  res.json({
    data: products,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      brands,
      specs,
    },
  });
}

export async function getProduct(req: Request, res: Response) {
  const product = await findProductBySlug(String(req.params.slug));
  if (!product) {
    res
      .status(404)
      .json({ error: { code: "NOT_FOUND", message: "Product not found" } });
    return;
  }
  res.json({ data: product });
}
