import { pool } from '../database/db';
import { failPayment } from '../models/order.model';
import { confirmPayment } from '../services/checkout.service';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { withTransaction } from '../database/db';
import { cancelPaidOrder, lockOrder } from '../models/adminOrder.model';
import type { OrderDetail } from '../models/order.model';
import { PROBLEM_REASONS, addCustomerMessage, findProblemsForOrder, openProblem } from '../models/problem.model';
import { sendOrderCancelledEmail } from '../services/email.service';
import { formatMoney } from '../utils/money';
import { BadImageError, uploadPhotos } from '../services/upload.service';
import { deleteImages } from '../services/storage.service';
import { countUnreadReplies, markProblemSeen } from '../models/problem.model';
import { RETURN_DAYS, RETURN_REASONS, ReturnError, createReturn, findReturnableItems, findReturnsForOrder } from '../models/return.model';


// Up to 3 photos, uploaded before the message is saved. Returns the links, or sends the error and returns null.
async function takePhotos(req: Request, res: Response, reference: string) {
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  if (files.length > 3) {
    fail(res, 400, 'TOO_MANY', 'Attach up to 3 photos.');
    return null;
  }
  try {
    return await uploadPhotos(files, `problems/${reference}`);
  } catch (err) {
    if (err instanceof BadImageError) {
      fail(res, 400, 'BAD_IMAGE', err.message);
      return null;
    }
    throw err;
  }
}

const fail = (res: Response, status: number, code: string, message: string) =>
  res.status(status).json({ error: { code, message } });

// requireOrderAccess has already checked this order belongs to them
const theOrder = (res: Response) => res.locals.order as OrderDetail;

export async function cancelMyOrder(_req: Request, res: Response) {
  const { reference, paymentStatus } = theOrder(res);

  // Not paid yet: check with Paystack first, in case they paid a moment ago
  if (paymentStatus === 'pending') {
    const status = await confirmPayment(reference);
    if (status === 'successful') {
      return fail(res, 409, 'ALREADY_PAID', 'This order has just been paid. Refresh the page to see it.');
    }
    // Gives the held stock and any discount code back
    await failPayment(reference, 'abandoned', 'Cancelled by the customer before paying');
    await pool.query(
      `UPDATE orders SET fulfilment_status = 'cancelled', cancelled_at = now(), cancelled_by_customer = true
       WHERE reference = $1 AND payment_status IN ('abandoned', 'failed')`,
      [reference],
    );
    return res.json({ data: { status: 'cancelled' } });
  }

  const result = await withTransaction(async (db) => {
    const order = await lockOrder(db, reference);
    // Same rule as the admin: paid, and not shipped yet
    if (!order || order.paymentStatus !== 'successful' || order.fulfilmentStatus !== 'processing') return null;
    await cancelPaidOrder(db, order.id, null);
    await db.query(`UPDATE orders SET cancelled_by_customer = true WHERE id = $1`, [order.id]);
    return order;
  });
  if (!result) return fail(res, 409, 'CANT_CANCEL', 'This order has already shipped or been cancelled, so it can’t be cancelled here. Report a problem instead.');

  sendOrderCancelledEmail(result.email, result.customerName, reference, formatMoney(result.total, result.currency))
    .catch((err) => console.error('Cancel email failed', err));
  return res.json({ data: { status: 'cancelled' } });
}

export async function listMyProblems(_req: Request, res: Response) {
  return res.json({ data: await findProblemsForOrder(theOrder(res).id) });
}

const reportSchema = z.object({
  reason: z.enum(PROBLEM_REASONS),
  message: z.string().trim().min(5, 'Tell us a little more.').max(2000),
});

export async function reportProblem(req: Request, res: Response) {
  const parsed = reportSchema.safeParse(req.body ?? {});
  if (!parsed.success) return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0].message);
  const order = theOrder(res);
  if (['failed', 'abandoned'].includes(order.paymentStatus)) return fail(res, 400, 'NOT_PAID', 'Problems can only be reported on paid orders.');

  const images = await takePhotos(req, res, order.reference);
  if (!images) return;

  const id = await withTransaction((db) => openProblem(db, order.id, parsed.data.reason, parsed.data.message, images));
  if (!id) {
    await deleteImages(images); // not saved, so don't keep the photos
    return fail(res, 409, 'ALREADY_OPEN', 'You already have an open report on this order. Add a message to it instead.');
  }
  return res.status(201).json({ data: await findProblemsForOrder(order.id) });
}

const messageSchema = z.object({ message: z.string().trim().min(1).max(2000) });

export async function replyToProblem(req: Request, res: Response) {
  const parsed = messageSchema.safeParse(req.body ?? {});
  const problemId = Number(req.params.problemId);
  if (!parsed.success || !Number.isInteger(problemId)) return fail(res, 400, 'VALIDATION_ERROR', 'Write a message first.');
  const order = theOrder(res);

  const images = await takePhotos(req, res, order.reference);
  if (!images) return;

  const outcome = await withTransaction((db) => addCustomerMessage(db, order.id, problemId, parsed.data.message, images));
  if (outcome !== 'ok') await deleteImages(images);
  if (outcome === 'not_found') return fail(res, 404, 'NOT_FOUND', 'Report not found.');
  if (outcome === 'other_open') return fail(res, 409, 'ALREADY_OPEN', 'You have another open report on this order. Reply there instead.');
  return res.json({ data: await findProblemsForOrder(order.id) });
}

export async function markSeen(req: Request, res: Response) {
  const problemId = Number(req.params.problemId);
  if (Number.isInteger(problemId)) await markProblemSeen(theOrder(res).id, problemId);
  return res.status(204).end();
}

// For signed-in customers: how many replies they haven't read, for the badge
export async function myNotifications(req: Request, res: Response) {
  const user = req.user!;
  return res.json({ data: { unreadReplies: await countUnreadReplies(user.id, user.email, user.emailVerified) } });
}


// Open only while delivered, paid and within the window
function returnWindow(order: OrderDetail) {
  if (order.fulfilmentStatus !== 'delivered' || !order.deliveredAt) return { open: false, message: 'Returns open once your order has been delivered.' };
  if (order.paymentStatus !== 'successful') return { open: false, message: 'This order has already been refunded.' };
  const deadline = new Date(new Date(order.deliveredAt).getTime() + RETURN_DAYS * 86_400_000);
  const day = deadline.toLocaleDateString('en-NG', { day: 'numeric', month: 'long', timeZone: 'Africa/Lagos' });
  if (deadline < new Date()) return { open: false, message: `The ${RETURN_DAYS}-day return window closed on ${day}.` };
  return { open: true, message: `You can return items until ${day}.` };
}

export async function getMyReturns(_req: Request, res: Response) {
  const order = theOrder(res);
  const [items, returns] = await Promise.all([findReturnableItems(order.id), findReturnsForOrder(order.id)]);
  return res.json({ data: { window: returnWindow(order), items, returns } });
}

const returnSchema = z.object({
  reason: z.enum(RETURN_REASONS),
  details: z.string().trim().min(5, 'Tell us a little more.').max(2000),
  items: z.string(), // sent as JSON inside the form upload
});
const returnItemsSchema = z.array(z.object({ orderItemId: z.number().int().positive(), quantity: z.number().int().positive() })).min(1).max(50);

export async function requestReturn(req: Request, res: Response) {
  const order = theOrder(res);
  const window = returnWindow(order);
  if (!window.open) return fail(res, 400, 'WINDOW_CLOSED', window.message);

  const parsed = returnSchema.safeParse(req.body ?? {});
  if (!parsed.success) return fail(res, 400, 'VALIDATION_ERROR', parsed.error.issues[0].message);
  let items: z.infer<typeof returnItemsSchema>;
  try {
    items = returnItemsSchema.parse(JSON.parse(parsed.data.items));
  } catch {
    return fail(res, 400, 'VALIDATION_ERROR', 'Choose at least one item to return.');
  }

  const images = await takePhotos(req, res, order.reference);
  if (!images) return;

  try {
    await withTransaction((db) => createReturn(db, { orderId: order.id, reason: parsed.data.reason, details: parsed.data.details, images, items }));
  } catch (err) {
    await deleteImages(images);
    if (err instanceof ReturnError) return fail(res, err.status, err.code, err.message);
    throw err;
  }
  return getMyReturns(req, res);
}