import type { Request, Response } from 'express';
import { getOrderDetail, listOrdersForUser } from '../models/order.model';
import type { OrderDetail } from '../models/order.model';
import { signOrderToken } from '../utils/orderToken';

const notFound = (res: Response) =>
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: 'We couldn’t find an order with those details.' },
  });

// Remove internal fields before sending to the browser
function toPublic(order: OrderDetail) {
  const { id, userId, ...rest } = order;
  return rest;
}

export async function listMyOrders(req: Request, res: Response) {
  const user = req.user!;
  res.json({ data: await listOrdersForUser(user.id, user.email, user.emailVerified) });
}


export async function getMyOrder(req: Request, res: Response) {
  const user = req.user!;
  const order = await getOrderDetail(String(req.params.reference).toUpperCase());
  const owns = order && (order.userId === user.id || (user.emailVerified && order.email === user.email));
  if (!owns) return notFound(res); // same 404 whether it doesn't exist or isn't theirs
  res.json({ data: toPublic(order) });
}


export async function lookupOrder(req: Request, res: Response) {
  const { reference, email } = req.body as { reference: string; email: string };
  const order = await getOrderDetail(reference);
  if (!order || order.email !== email || ['failed', 'abandoned'].includes(order.paymentStatus)) {
    return notFound(res); // one message for every failure: never reveal which part was wrong
  }
   res.json({ data: toPublic(order), meta: { accessToken: signOrderToken(order.reference) } });
}