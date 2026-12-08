import type { Request, Response } from "express";
import { z } from "zod";
import { withTransaction } from "../database/db";
import {
  PRODUCT_STATUSES,
  ProductSaveError,
  createDraftProduct,
  findAdminProduct,
  findAdminProducts,
  findProductFormMeta,
  saveProduct,
} from "../models/adminProduct.model";
import { logAdminAction } from "../models/audit.model";
import { deleteProduct } from "../models/adminProduct.model";
import { deleteImages } from "../services/storage.service";

const fail = (res: Response, status: number, code: string, message: string) =>
  res.status(status).json({ error: { code, message } });

const PAGE_SIZE = 25;

const listSchema = z.object({
  q: z.string().trim().max(100).catch(""),
  status: z.enum(PRODUCT_STATUSES).nullable().catch(null),
  category: z.coerce.number().int().positive().nullable().catch(null),
  page: z.coerce.number().int().min(1).catch(1),
});

export async function listProducts(req: Request, res: Response) {
  const { q, status, category, page } = listSchema.parse(req.query);
  const { products, total } = await findAdminProducts({
    q,
    status,
    categoryId: category,
    page,
    pageSize: PAGE_SIZE,
  });
  res.json({ data: products, meta: { page, pageSize: PAGE_SIZE, total } });
}

export async function getProductFormMeta(_req: Request, res: Response) {
  res.json({ data: await findProductFormMeta() });
}

export async function getProduct(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return fail(res, 404, 'NOT_FOUND', 'Product not found.');
  const product = await findAdminProduct(id);
  if (!product) return fail(res, 404, 'NOT_FOUND', 'Product not found.');
  return res.json({ data: product });
}
const createSchema = z.object({
  name: z.string().trim().min(2).max(200),
  categoryId: z.number().int().positive(),
});

export async function createProduct(req: Request, res: Response) {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success)
    return fail(
      res,
      400,
      "VALIDATION_ERROR",
      "Give the product a name and a category.",
    );
  const actorId = req.user!.id;

  const id = await withTransaction(async (db) => {
    const productId = await createDraftProduct(db, parsed.data);
    await logAdminAction(
      {
        userId: actorId,
        action: "product.created",
        entityType: "product",
        entityId: productId,
        details: { name: parsed.data.name },
      },
      db,
    );
    return productId;
  });
  res.status(201).json({ data: { id } });
}

const saveSchema = z.object({
  name: z.string().trim().min(2).max(200),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(200)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug can only use letters, numbers and dashes.",
    ),
  description: z.string().max(10_000),
  categoryId: z.number().int().positive(),
  subcategoryId: z.number().int().positive().nullable(),
  brandId: z.number().int().positive().nullable(),
  status: z.enum(PRODUCT_STATUSES),
  specs: z
    .array(
      z.object({
        attributeId: z.number().int(),
        values: z.array(z.string().trim().max(200)).max(20),
      }),
    )
    .max(100),
  variants: z
    .array(
      z.object({
        id: z.number().int().positive().optional(),
        sku: z.string().trim().min(2).max(64),
        name: z.string().trim().min(1).max(120),
        priceKobo: z.number().int().min(0),
        compareAtPriceKobo: z.number().int().min(0).nullable(),
        isDefault: z.boolean(),
        isActive: z.boolean(),
        options: z
          .array(
            z.object({
              optionTypeId: z.number().int(),
              value: z.string().trim().min(1).max(80),
            }),
          )
          .max(10),
      }),
    )
    .min(1)
    .max(50),
});

// Rules that need the whole product in view, checked before anything is written
function checkRules(input: z.infer<typeof saveSchema>): string | null {
  const defaults = input.variants.filter((v) => v.isDefault);
  if (defaults.length !== 1 || !defaults[0].isActive)
    return "Pick exactly one default variant, and keep it switched on.";

  const skus = input.variants.map((v) => v.sku.toLowerCase());
  if (new Set(skus).size !== skus.length)
    return "Two variants have the same SKU.";

  const badSale = input.variants.find(
    (v) => v.compareAtPriceKobo !== null && v.compareAtPriceKobo <= v.priceKobo,
  );
  if (badSale)
    return `"${badSale.name}": the "was" price has to be higher than the price, or left empty.`;

  if (
    input.status === "published" &&
    !input.variants.some((v) => v.isActive && v.priceKobo > 0)
  ) {
    return "To publish, at least one switched-on variant needs a price.";
  }
  return null;
}

export async function updateProduct(req: Request, res: Response) {
  const id = Number(req.params.id);
  const parsed = saveSchema.safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) {
    return fail(
      res,
      400,
      "VALIDATION_ERROR",
      parsed.error?.issues[0]?.message ?? "Check the form and try again.",
    );
  }
  const ruleProblem = checkRules(parsed.data);
  if (ruleProblem) return fail(res, 400, "VALIDATION_ERROR", ruleProblem);

  const actorId = req.user!.id;
  try {
    await withTransaction(async (db) => {
      await saveProduct(db, id, parsed.data);
      await logAdminAction(
        {
          userId: actorId,
          action: "product.updated",
          entityType: "product",
          entityId: id,
          details: { status: parsed.data.status },
        },
        db,
      );
    });
  } catch (err) {
    if (err instanceof ProductSaveError)
      return fail(res, err.status, err.code, err.message);
    // Postgres caught a clash: name the field so the admin knows what to change
    const pg = err as { code?: string; constraint?: string };
    if (pg.code === "23505" && pg.constraint === "products_slug_key")
      return fail(
        res,
        409,
        "SLUG_TAKEN",
        "Another product already uses that slug.",
      );
    if (pg.code === "23505" && pg.constraint === "product_variants_sku_key")
      return fail(
        res,
        409,
        "SKU_TAKEN",
        "That SKU is already used by another product.",
      );
    if (pg.code === "23503")
      return fail(
        res,
        400,
        "BAD_REFERENCE",
        "The category, subcategory or brand isn't valid. Check that the subcategory belongs to the category.",
      );
    throw err;
  }

  res.json({ data: await findAdminProduct(id) });
}

export async function removeProduct(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id))
    return fail(res, 400, "VALIDATION_ERROR", "Invalid product.");
  const actorId = req.user!.id;

  let imageUrls: string[] = [];
  try {
    await withTransaction(async (db) => {
      const deleted = await deleteProduct(db, id);
      imageUrls = deleted.imageUrls;
      await logAdminAction(
        {
          userId: actorId,
          action: "product.deleted",
          entityType: "product",
          entityId: id,
          details: { name: deleted.name },
        },
        db,
      );
    });
  } catch (err) {
    if (err instanceof ProductSaveError)
      return fail(res, err.status, err.code, err.message);
    throw err;
  }

  await deleteImages(imageUrls); // the files go once the database delete has definitely happened
  return res.status(204).end();
}
const statusSchema = z.object({ status: z.enum(PRODUCT_STATUSES) });

// Quick status change (archive, restore, publish) without saving the whole form
export async function setProductStatus(req: Request, res: Response) {
  const id = Number(req.params.id);
  const parsed = statusSchema.safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) return fail(res, 400, 'VALIDATION_ERROR', 'Choose a valid status.');
  const { status } = parsed.data;
  const actorId = req.user!.id;

  const outcome = await withTransaction(async (db): Promise<'ok' | 'not_found' | 'cant_publish' | 'no_image'> => {
    const found = await db.query(`SELECT 1 FROM products WHERE id = $1 FOR UPDATE`, [id]);
    if (!found.rowCount) return 'not_found';

    // Publishing needs a priced variant and at least one image
    if (status === 'published') {
      const { rows } = await db.query<{ priced: boolean; pictured: boolean }>(
        `
        SELECT EXISTS (SELECT 1 FROM product_variants WHERE product_id = $1 AND is_active AND price_kobo > 0) AS priced,
               EXISTS (SELECT 1 FROM product_images WHERE product_id = $1) AS pictured
        `,
        [id],
      );
      if (!rows[0]?.priced) return 'cant_publish';
      if (!rows[0]?.pictured) return 'no_image';
    }

    await db.query(`UPDATE products SET status = $2, edited_in_admin = true, updated_at = now() WHERE id = $1`, [id, status]);
    await db.query(`SELECT refresh_product_search($1::bigint[])`, [[id]]);
    await logAdminAction({ userId: actorId, action: 'product.status_changed', entityType: 'product', entityId: id, details: { status } }, db);
    return 'ok';
  });

  if (outcome === 'not_found') return fail(res, 404, 'NOT_FOUND', 'Product not found.');
  if (outcome === 'cant_publish') return fail(res, 400, 'VALIDATION_ERROR', 'To publish, at least one switched-on variant needs a price.');
  if (outcome === 'no_image') return fail(res, 400, 'VALIDATION_ERROR', 'Add at least one image before publishing.');
  return res.json({ data: await findAdminProduct(id) });
}
