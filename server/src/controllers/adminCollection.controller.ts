import type { Request, Response } from 'express';
import { z } from 'zod';
import { withTransaction } from '../database/db';
import {
  addToCollection,
  deleteCollection,
  findCollection,
  findCollections,
  insertCollection,
  removeFromCollection,
  reorderCollection,
  updateCollection,
} from '../models/adminCollection.model';
import { logAdminAction } from '../models/audit.model';
import { clearCampaignCache } from './campaign.controller';
import { clearHomeCache } from './home.controller';

const fail = (res: Response, status: number, code: string, message: string) =>
  res.status(status).json({ error: { code, message } });

// Collections feed the homepage and campaign banner, so changes show straight away
const refreshStore = () => {
  clearHomeCache();
  clearCampaignCache();
};

const idOf = (value: unknown) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
};

// Sends the collection back as it now is, or a 404
async function respond(res: Response, id: number) {
  const collection = await findCollection(id);
  if (!collection) return fail(res, 404, 'NOT_FOUND', 'Collection not found.');
  return res.json({ data: collection });
}

export async function listCollections(_req: Request, res: Response) {
  return res.json({ data: await findCollections() });
}

export async function getCollection(req: Request, res: Response) {
  const id = idOf(req.params.id);
  if (!id) return fail(res, 404, 'NOT_FOUND', 'Collection not found.');
  return respond(res, id);
}

const createSchema = z.object({ name: z.string().trim().min(2).max(80), description: z.string().trim().max(300).default('') });

export async function createCollection(req: Request, res: Response) {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, 'VALIDATION_ERROR', 'Give the collection a name.');
  const id = await withTransaction(async (db) => {
    const newId = await insertCollection(db, parsed.data.name, parsed.data.description);
    await logAdminAction({ userId: req.user!.id, action: 'collection.created', entityType: 'collection', entityId: newId, details: { name: parsed.data.name } }, db);
    return newId;
  });
  res.status(201);
  return respond(res, id);
}

const updateSchema = createSchema.extend({ isActive: z.boolean() });

export async function editCollection(req: Request, res: Response) {
  const id = idOf(req.params.id);
  const parsed = updateSchema.safeParse(req.body);
  if (!id || !parsed.success) return fail(res, 400, 'VALIDATION_ERROR', 'Give the collection a name.');
  if (!(await updateCollection(id, parsed.data))) return fail(res, 404, 'NOT_FOUND', 'Collection not found.');
  refreshStore();
  return respond(res, id);
}

export async function removeCollection(req: Request, res: Response) {
  const id = idOf(req.params.id);
  if (!id) return fail(res, 404, 'NOT_FOUND', 'Collection not found.');
  const outcome = await deleteCollection(id);
  if (outcome === 'not_found') return fail(res, 404, 'NOT_FOUND', 'Collection not found.');
  if (outcome === 'system') return fail(res, 409, 'SYSTEM', "The homepage uses this collection, so it can't be deleted. Switch it off instead.");
  await logAdminAction({ userId: req.user!.id, action: 'collection.deleted', entityType: 'collection', entityId: id });
  refreshStore();
  return res.status(204).end();
}

export async function addCollectionProduct(req: Request, res: Response) {
  const id = idOf(req.params.id);
  const productId = idOf(req.body?.productId);
  if (!id || !productId) return fail(res, 400, 'VALIDATION_ERROR', 'Choose a product.');
  try {
    await addToCollection(id, productId);
  } catch (err) {
    if ((err as { code?: string }).code === '23503') return fail(res, 404, 'NOT_FOUND', 'That collection or product no longer exists.');
    throw err;
  }
  refreshStore();
  return respond(res, id);
}

export async function removeCollectionProduct(req: Request, res: Response) {
  const id = idOf(req.params.id);
  const productId = idOf(req.params.productId);
  if (!id || !productId) return fail(res, 404, 'NOT_FOUND', 'Not found.');
  await removeFromCollection(id, productId);
  refreshStore();
  return respond(res, id);
}

const orderSchema = z.object({ productIds: z.array(z.number().int().positive()).max(500) });

export async function reorderCollectionProducts(req: Request, res: Response) {
  const id = idOf(req.params.id);
  const parsed = orderSchema.safeParse(req.body);
  if (!id || !parsed.success) return fail(res, 400, 'VALIDATION_ERROR', 'Invalid order.');
  const ok = await withTransaction((db) => reorderCollection(db, id, parsed.data.productIds));
  if (!ok) return fail(res, 409, 'STALE', 'The collection changed in another tab. Reload and try again.');
  refreshStore();
  return respond(res, id);
}