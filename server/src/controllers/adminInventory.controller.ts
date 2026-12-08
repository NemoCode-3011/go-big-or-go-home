import type { Request, Response } from 'express';
import { z } from 'zod';
import { withTransaction } from '../database/db';
import { STOCK_FILTERS, adjustStock, findInventory, findStockCounts, findStockHistory, setThreshold } from '../models/adminInventory.model';

const fail = (res: Response, status: number, code: string, message: string) =>
  res.status(status).json({ error: { code, message } });

const PAGE_SIZE = 30;

const listSchema = z.object({
  filter: z.enum(STOCK_FILTERS).catch('low'),
  q: z.string().trim().max(100).catch(''),
  page: z.coerce.number().int().min(1).catch(1),
});

export async function listInventory(req: Request, res: Response) {
  const { filter, q, page } = listSchema.parse(req.query);
  const [{ items, total }, counts] = await Promise.all([
    findInventory({ filter, q, page, pageSize: PAGE_SIZE }),
    findStockCounts(),
  ]);
  return res.json({ data: items, meta: { page, pageSize: PAGE_SIZE, total, counts } });
}

export async function getStockHistory(req: Request, res: Response) {
  return res.json({ data: await findStockHistory(Number(req.params.variantId)) });
}

const adjustSchema = z.object({
  reason: z.enum(['restock', 'damaged', 'correction']),
  quantity: z.number().int().min(0).max(100_000),
  note: z.string().max(300).default(''),
});

export async function adjustVariantStock(req: Request, res: Response) {
  const variantId = Number(req.params.variantId);
  const parsed = adjustSchema.safeParse(req.body);
  if (!Number.isInteger(variantId) || !parsed.success) return fail(res, 400, 'VALIDATION_ERROR', 'Enter a whole number.');
  if (parsed.data.reason !== 'correction' && parsed.data.quantity === 0) {
    return fail(res, 400, 'VALIDATION_ERROR', 'Enter how many, more than 0.');
  }

  const result = await withTransaction((db) => adjustStock(db, variantId, parsed.data, req.user!.id));

  if (result.kind === 'not_found') return fail(res, 404, 'NOT_FOUND', 'Variant not found.');
  if (result.kind === 'no_change') return fail(res, 400, 'NO_CHANGE', "That's already the count, so nothing changed.");
  if (result.kind === 'too_low') return fail(res, 400, 'TOO_LOW', `There are only ${result.onHand} on hand, so you can't remove that many.`);
  return res.json({ data: { onHand: result.onHand } });
}

const thresholdSchema = z.object({ threshold: z.number().int().min(0).max(10_000) });

export async function updateThreshold(req: Request, res: Response) {
  const variantId = Number(req.params.variantId);
  const parsed = thresholdSchema.safeParse(req.body);
  if (!Number.isInteger(variantId) || !parsed.success) return fail(res, 400, 'VALIDATION_ERROR', 'Enter a whole number, 0 or more.');
  if (!(await setThreshold(variantId, parsed.data.threshold))) return fail(res, 404, 'NOT_FOUND', 'Variant not found.');
  return res.json({ data: { threshold: parsed.data.threshold } });
}