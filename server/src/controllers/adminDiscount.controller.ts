import type { Request, Response } from 'express';
import { z } from 'zod';
import { withTransaction } from '../database/db';
import { findDiscount, findDiscounts, insertDiscount, setDiscountActive, updateDiscount } from '../models/adminDiscount.model';
import { logAdminAction } from '../models/audit.model';

const fail = (res: Response, status: number, code: string, message: string) =>
  res.status(status).json({ error: { code, message } });

const discountSchema = z
  .object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,30}$/, 'Codes are 3 to 30 letters, numbers, dashes or underscores.'),
    type: z.enum(['percentage', 'fixed']),
    value: z.number().int().positive('The discount has to be more than 0.'),
    minSubtotalKobo: z.number().int().min(0),
    usageLimit: z.number().int().positive().nullable(),
    perCustomerLimit: z.number().int().positive().nullable(),
    startsAt: z.iso.datetime().nullable(),
    endsAt: z.iso.datetime().nullable(),
    isActive: z.boolean(),
  })
  .refine((d) => d.type !== 'percentage' || d.value <= 100, { message: 'A percentage can be at most 100.' })
  .refine((d) => !d.startsAt || !d.endsAt || new Date(d.endsAt) > new Date(d.startsAt), { message: 'The end has to be after the start.' });

const firstIssue = (err: z.ZodError) => err.issues[0]?.message ?? 'Check the form and try again.';
const isCodeTaken = (err: unknown) => (err as { code?: string }).code === '23505';

export async function listDiscounts(req: Request, res: Response) {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 50) : '';
  return res.json({ data: await findDiscounts(q) });
}

export async function getDiscount(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return fail(res, 404, 'NOT_FOUND', 'Discount code not found.'); // e.g. /discounts/abc
  const discount = await findDiscount(id);
  if (!discount) return fail(res, 404, 'NOT_FOUND', 'Discount code not found.');
  return res.json({ data: discount });
}

export async function createDiscount(req: Request, res: Response) {
  const parsed = discountSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, 'VALIDATION_ERROR', firstIssue(parsed.error));

  try {
    const id = await withTransaction(async (db) => {
      const newId = await insertDiscount(db, parsed.data);
      await logAdminAction({ userId: req.user!.id, action: 'discount.created', entityType: 'discount', entityId: newId, details: { code: parsed.data.code } }, db);
      return newId;
    });
    return res.status(201).json({ data: await findDiscount(id) });
  } catch (err) {
    if (isCodeTaken(err)) return fail(res, 409, 'CODE_TAKEN', 'That code already exists.');
    throw err;
  }
}

export async function editDiscount(req: Request, res: Response) {
  const id = Number(req.params.id);
  const parsed = discountSchema.safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) return fail(res, 400, 'VALIDATION_ERROR', parsed.success ? 'Invalid code.' : firstIssue(parsed.error));

  try {
    const outcome = await withTransaction(async (db) => {
      const result = await updateDiscount(db, id, parsed.data);
      if (result === 'ok') {
        await logAdminAction({ userId: req.user!.id, action: 'discount.updated', entityType: 'discount', entityId: id, details: { code: parsed.data.code } }, db);
      }
      return result;
    });
    if (outcome === 'not_found') return fail(res, 404, 'NOT_FOUND', 'Discount code not found.');
    if (outcome === 'locked') return fail(res, 409, 'LOCKED', "This code has been used, so its code and type can't change. Make a new code instead.");
    if (outcome === 'below_used') return fail(res, 400, 'VALIDATION_ERROR', "The use limit can't be lower than the number of times it's already been used.");
    return res.json({ data: await findDiscount(id) });
  } catch (err) {
    if (isCodeTaken(err)) return fail(res, 409, 'CODE_TAKEN', 'That code already exists.');
    throw err;
  }
}

export async function toggleDiscount(req: Request, res: Response) {
  const id = Number(req.params.id);
  const isActive = req.body?.isActive;
  if (!Number.isInteger(id) || typeof isActive !== 'boolean') return fail(res, 400, 'VALIDATION_ERROR', 'Invalid request.');
  if (!(await setDiscountActive(id, isActive))) return fail(res, 404, 'NOT_FOUND', 'Discount code not found.');
  await logAdminAction({ userId: req.user!.id, action: isActive ? 'discount.switched_on' : 'discount.switched_off', entityType: 'discount', entityId: id });
  return res.json({ data: await findDiscount(id) });
}