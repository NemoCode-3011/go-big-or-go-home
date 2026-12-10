import type { NextFunction, Request, Response } from 'express';
import { getOrderDetail } from '../models/order.model';
import { verifyOrderToken } from '../utils/orderToken';
import type { OrderDetail } from '../models/order.model';

export function hasOrderAccess(
  order: OrderDetail | null,
  user: Request['user'],
  token: string,
  reference: string,
) {
  const isOwner = Boolean(order && user && (order.userId === user.id || (user.emailVerified && order.email === user.email)));
  const hasToken = Boolean(order && token && verifyOrderToken(token, reference));
  return Boolean(order && (isOwner || hasToken));
}

// Lets in the signed-in owner, or a guest holding a token from Order lookup.
// Everyone else gets the same 404 as a wrong lookup, so we never confirm an order exists.
export async function requireOrderAccess(req: Request, res: Response, next: NextFunction) {
  const reference = String(req.params.reference).toUpperCase();
  const order = await getOrderDetail(reference);
  const token = req.get('x-order-token') ?? (typeof req.query.t === 'string' ? req.query.t : '');

  if (!hasOrderAccess(order, req.user, token, reference)) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'We couldn’t find that order.' } });
  }
  res.locals.order = order;
  next();
}