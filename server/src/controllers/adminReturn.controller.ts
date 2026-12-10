import type { Request, Response } from 'express';
import { z } from 'zod';
import { withTransaction } from '../database/db';
import { logAdminAction } from '../models/audit.model';
import { RETURN_TABS, findReturn, findReturns, lockReturn, restockReturnItems, updateReturn } from '../models/return.model';
import { sendReturnEmail } from '../services/email.service';
import { RefundError, requestRefund } from '../services/refund.service';

const fail = (res: Response, status: number, code: string, message: string) =>
  res.status(status).json({ error: { code, message } });

export async function listReturns(req: Request, res: Response) {
  const tab = RETURN_TABS.find((t) => t === req.query.status) ?? 'requested';
  return res.json({ data: await findReturns(tab) });
}

export async function getReturn(req: Request, res: Response) {
  const id = Number(req.params.id);
  const found = Number.isInteger(id) ? await findReturn(id) : null;
  if (!found) return fail(res, 404, 'NOT_FOUND', 'Return not found.');
  return res.json({ data: found });
}

// Moves a return one step on, checked against its locked row, then emails the customer
async function step(
  req: Request,
  res: Response,
  opts: {
    from: string;
    to: 'approved' | 'rejected' | 'received' | 'declined';
    stamp: 'decided_at' | 'received_at';
    note: string | null;
    extra?: (db: Parameters<Parameters<typeof withTransaction>[0]>[0], id: number) => Promise<void>;
  },
) {
  const id = Number(req.params.id);
  const ok = await withTransaction(async (db) => {
    const current = await lockReturn(db, id);
    if (!current || current.status !== opts.from) return false;
    await updateReturn(db, id, { status: opts.to, staffNote: opts.note, decidedBy: req.user!.id, stamp: opts.stamp });
    if (opts.extra) await opts.extra(db, id);
    await logAdminAction({ userId: req.user!.id, action: `return.${opts.to}`, entityType: 'return', entityId: id, details: opts.note ? { note: opts.note } : {} }, db);
    return true;
  });
  if (!ok) return fail(res, 409, 'INVALID_STATUS', `Only returns that are ${opts.from} can be marked ${opts.to}. Reload the page.`);

  const updated = await findReturn(id);
  sendReturnEmail(updated.email, updated.customerName, updated.orderReference, opts.to, opts.note).catch((err) => console.error('Return email failed', err));
  return res.json({ data: updated });
}

const noteSchema = z.object({ note: z.string().trim().max(500).optional() });

export async function approveReturn(req: Request, res: Response) {
  const parsed = noteSchema.safeParse(req.body ?? {});
  return step(req, res, { from: 'requested', to: 'approved', stamp: 'decided_at', note: parsed.success ? parsed.data.note || null : null });
}

export async function rejectReturn(req: Request, res: Response) {
  const parsed = z.object({ note: z.string().trim().min(5, 'Tell the customer why.').max(500) }).safeParse(req.body ?? {});
  if (!parsed.success) return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0].message);
  return step(req, res, { from: 'requested', to: 'rejected', stamp: 'decided_at', note: parsed.data.note });
}

export async function receiveReturn(req: Request, res: Response) {
  return step(req, res, { from: 'approved', to: 'received', stamp: 'received_at', note: null });
}

export async function declineReturn(req: Request, res: Response) {
  const parsed = z.object({ note: z.string().trim().min(10, 'Explain what you found, and how the item will get back to them.').max(1000) }).safeParse(req.body ?? {});
  if (!parsed.success) return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0].message);
  return step(req, res, { from: 'received', to: 'declined', stamp: 'decided_at', note: parsed.data.note });
}

// Refunds through the same safe path as the order page, then closes the return
const acceptSchema = z.object({
  amount: z.number().int().positive('Enter an amount above 0.'),
  restock: z.array(z.number().int().positive()).max(50).default([]),
});

// After inspection, the return is accepted: refund through the safe path, then put back what's sellable
export async function refundReturn(req: Request, res: Response) {
  const id = Number(req.params.id);
  const parsed = acceptSchema.safeParse(req.body ?? {});
  if (!parsed.success) return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0].message);

  const claimed = await withTransaction(async (db) => {
    const current = await lockReturn(db, id);
    if (!current) return null;
    if (current.status !== 'received') return false;
    await updateReturn(db, id, { status: 'refunding', stamp: null });
    return true;
  });
  if (claimed === null) return fail(res, 404, 'NOT_FOUND', 'Return not found.');
  if (claimed === false) return fail(res, 409, 'INVALID_STATUS', 'Check the item first: refund once the return has been received.');

  const current = await findReturn(id);
  if (!current) return fail(res, 404, 'NOT_FOUND', 'Return not found.');

  try {
    await requestRefund({ orderReference: current.orderReference, amount: parsed.data.amount, reason: `Return #${id}`, actorId: req.user!.id, returnId: id });
  } catch (err) {
    if (err instanceof RefundError) {
      if (err.code === 'NO_ANSWER') {
        await withTransaction(async (db) => {
          await lockReturn(db, id);
          await restockReturnItems(db, id, parsed.data.restock, req.user!.id);
          await updateReturn(db, id, { status: 'refunded', stamp: 'refunded_at' });
          await logAdminAction({ userId: req.user!.id, action: 'return.refunded', entityType: 'return', entityId: id, details: { amount: parsed.data.amount, restocked: parsed.data.restock, providerAnswer: 'unknown' } }, db);
        });
        const updated = await findReturn(id);
        sendReturnEmail(updated.email, updated.customerName, updated.orderReference, 'refunded', null).catch((emailErr) => console.error('Return email failed', emailErr));
        return res.json({ data: updated });
      }
      await withTransaction(async (db) => {
        await lockReturn(db, id);
        await updateReturn(db, id, { status: 'received', stamp: null });
      });
      return fail(res, err.status, err.code, err.message);
    }
    throw err;
  }

  await withTransaction(async (db) => {
    await lockReturn(db, id);
    await restockReturnItems(db, id, parsed.data.restock, req.user!.id); // only what passed inspection
    await updateReturn(db, id, { status: 'refunded', stamp: 'refunded_at' });
    await logAdminAction({ userId: req.user!.id, action: 'return.refunded', entityType: 'return', entityId: id, details: { amount: parsed.data.amount, restocked: parsed.data.restock } }, db);
  });
  const updated = await findReturn(id);
  sendReturnEmail(updated.email, updated.customerName, updated.orderReference, 'refunded', null).catch((err) => console.error('Return email failed', err));
  return res.json({ data: updated });
}