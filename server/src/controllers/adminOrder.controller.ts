import type { Request, Response } from 'express';
import { z } from 'zod';
import { withTransaction } from '../database/db';
import {
  ORDER_TABS,
  cancelPaidOrder,
  findAdminOrder,
  findAdminOrders,
  findOrderHistory,
  findOrderTabCounts,
  lockOrder,
  markDelivered,
  markShipped,
  type LockedOrder,
} from '../models/adminOrder.model';
import { logAdminAction } from '../models/audit.model';
import { sendOrderCancelledEmail, sendOrderDeliveredEmail, sendOrderShippedEmail } from '../services/email.service';
import { formatMoney } from '../utils/money';

const fail = (res: Response, status: number, code: string, message: string) =>
  res.status(status).json({ error: { code, message } });

const PAGE_SIZE = 20;

const listSchema = z.object({
  tab: z.enum(ORDER_TABS).catch('to_ship'),
  q: z.string().trim().max(100).catch(''),
  page: z.coerce.number().int().min(1).catch(1),
});

export async function listOrders(req: Request, res: Response) {
  const { tab, q, page } = listSchema.parse(req.query);
  const [{ orders, total }, counts] = await Promise.all([
    findAdminOrders({ tab, q, page, pageSize: PAGE_SIZE }),
    findOrderTabCounts(),
  ]);
  res.json({ data: orders, meta: { page, pageSize: PAGE_SIZE, total, counts } });
}

export async function getOrder(req: Request, res: Response) {
  const order = await findAdminOrder(String(req.params.reference));
  if (!order) return fail(res, 404, 'NOT_FOUND', 'Order not found.');
  const history = await findOrderHistory(order.id);
  res.json({ data: { order, history } });
}

// ---------- Moving an order along ----------

type Step = 'ship' | 'deliver' | 'cancel';

// The only moves allowed, checked on the locked row, so the buttons can't be bypassed
const ALLOWED: Record<Step, (o: LockedOrder) => boolean> = {
  ship: (o) => o.paymentStatus === 'successful' && o.fulfilmentStatus === 'processing',
  deliver: (o) => o.fulfilmentStatus === 'shipped',
  cancel: (o) => o.paymentStatus === 'successful' && o.fulfilmentStatus === 'processing',
};

const NOT_ALLOWED: Record<Step, string> = {
  ship: 'Only paid orders that haven\'t shipped yet can be marked as shipped.',
  deliver: 'Only shipped orders can be marked as delivered.',
  cancel: 'Only paid orders that haven\'t shipped yet can be cancelled.',
};

const shipSchema = z.object({
  courier: z.string().trim().min(2).max(60),
  trackingReference: z.string().trim().min(3).max(80),
});
const cancelSchema = z.object({ reason: z.string().trim().max(300).optional() });

// One handler for all three moves: lock, check, change, log, then email after the commit
export function orderStep(step: Step) {
  return async (req: Request, res: Response) => {
    const reference = String(req.params.reference);
    const actorId = req.user!.id;

    let details: Record<string, string> = {};
    if (step === 'ship') {
      const parsed = shipSchema.safeParse(req.body);
      if (!parsed.success) return fail(res, 400, 'VALIDATION_ERROR', 'Enter the courier and tracking number.');
      details = parsed.data;
    }
    if (step === 'cancel') {
      const parsed = cancelSchema.safeParse(req.body ?? {});
      if (!parsed.success) return fail(res, 400, 'VALIDATION_ERROR', 'Keep the reason under 300 characters.');
      if (parsed.data.reason) details = { reason: parsed.data.reason };
    }

    const result = await withTransaction(async (db) => {
      const order = await lockOrder(db, reference);
      if (!order) return { kind: 'not_found' as const };
      if (!ALLOWED[step](order)) return { kind: 'not_allowed' as const };

      if (step === 'ship') await markShipped(db, order.id, details.courier, details.trackingReference);
      if (step === 'deliver') await markDelivered(db, order.id);
      if (step === 'cancel') await cancelPaidOrder(db, order.id, actorId);

      const action = { ship: 'order.shipped', deliver: 'order.delivered', cancel: 'order.cancelled' }[step];
      await logAdminAction({ userId: actorId, action, entityType: 'order', entityId: order.id, details }, db);
      return { kind: 'ok' as const, order };
    });

    if (result.kind === 'not_found') return fail(res, 404, 'NOT_FOUND', 'Order not found.');
    if (result.kind === 'not_allowed') return fail(res, 409, 'INVALID_STATUS', NOT_ALLOWED[step]);

    // The change is saved; a failed email shouldn't undo it or show the staff member an error
    const { email, customerName, currency, total } = result.order;
    const send =
      step === 'ship' ? sendOrderShippedEmail(email, customerName, reference, details.courier, details.trackingReference)
        : step === 'deliver' ? sendOrderDeliveredEmail(email, customerName, reference)
          : sendOrderCancelledEmail(email, customerName, reference, formatMoney(total, currency));
    send.catch((err) => console.error(`Order ${step} email failed`, err));

    res.json({ data: { status: 'ok' } });
  };
}