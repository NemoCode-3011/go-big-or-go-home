import type { Request, Response } from 'express';
import { z } from 'zod';
import { findPaymentIssues, findRefundsNeeded, resolvePaymentIssue } from '../models/adminPayment.model';
import { logAdminAction } from '../models/audit.model';
import { findOrderRefunds, findRecentRefunds, refundExists } from '../models/refund.model';
import { RefundError, requestRefund, syncRefund } from '../services/refund.service';
import { PaystackError } from '../services/paystack.service';

const fail = (res: Response, status: number, code: string, message: string) =>
  res.status(status).json({ error: { code, message } });

export async function listPaymentIssues(req: Request, res: Response) {
  const status = req.query.status === 'resolved' ? 'resolved' : 'open';
  return res.json({ data: await findPaymentIssues(status) });
}

const resolveSchema = z.object({ note: z.string().trim().min(3, 'Say briefly what you did.').max(500) });

export async function resolveIssue(req: Request, res: Response) {
  const id = Number(req.params.id);
  const parsed = resolveSchema.safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) return fail(res, 400, 'VALIDATION_ERROR', parsed.success ? 'Invalid issue.' : parsed.error.issues[0].message);
  if (!(await resolvePaymentIssue(id, parsed.data.note, req.user!.id))) return fail(res, 404, 'NOT_FOUND', 'Issue not found, or already resolved.');
  await logAdminAction({ userId: req.user!.id, action: 'payment_issue.resolved', entityType: 'payment_issue', entityId: id, details: { note: parsed.data.note } });
  return res.json({ data: { status: 'resolved' } });
}

export async function listRefundsNeeded(_req: Request, res: Response) {
  return res.json({ data: await findRefundsNeeded() });
}

export async function listRefunds(_req: Request, res: Response) {
  return res.json({ data: await findRecentRefunds() });
}

export async function getOrderRefunds(req: Request, res: Response) {
  return res.json({ data: await findOrderRefunds(String(req.params.reference)) });
}

const refundSchema = z.object({
  amount: z.number().int().positive('Enter an amount above 0.'),
  reason: z.string().trim().min(3, 'Give a short reason.').max(300),
});

export async function createOrderRefund(req: Request, res: Response) {
  const parsed = refundSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0].message);
  try {
    const reference = await requestRefund({ orderReference: String(req.params.reference), ...parsed.data, actorId: req.user!.id });
    return res.status(201).json({ data: { reference } });
  } catch (err) {
    if (err instanceof RefundError) return fail(res, err.status, err.code, err.message);
    throw err;
  }
}

export async function checkRefund(req: Request, res: Response) {
  const reference = String(req.params.reference);
  if (!(await refundExists(reference))) return fail(res, 404, 'NOT_FOUND', 'Refund not found.');
  try {
    return res.json({ data: { status: await syncRefund(reference) } });
  } catch (err) {
    if (err instanceof RefundError) return fail(res, err.status, err.code, err.message);
    if (err instanceof PaystackError) return fail(res, 502, 'PAYSTACK_ERROR', `Paystack said: ${err.message}`);
    return fail(res, 504, 'NO_ANSWER', "Paystack didn't answer. Try again in a minute.");
  }
}