import type { Request, Response } from 'express';
import { getOrderDetail, getOrderSummary } from '../models/order.model';
import { CheckoutError, confirmPayment, placeOrder } from '../services/checkout.service';
import type { CheckoutInput } from '../validators/checkout.validator';
import { hasOrderAccess } from '../middleware/orderAccess';
import { signOrderToken } from '../utils/orderToken';

function maskEmail(email: string) {
  const [name, domain] = email.split('@');
  return `${name.slice(0, 2)}***@${domain}`;
}


export async function createCheckout(req: Request, res: Response) {
  try {
    const result = await placeOrder(req.body as CheckoutInput, req.user?.id ?? null);
    res.status(201).json({ data: result });
  } catch (err) {
    if (err instanceof CheckoutError) {
      res.status(err.status).json({ error: { code: err.code, message: err.message } });
      return;
    }
    throw err; // anything else is a real crash → errorHandler
  }
}

export async function getCheckoutResult(req: Request, res: Response) {
  const reference = typeof req.query.reference === 'string' ? req.query.reference : '';
  const token = typeof req.query.t === 'string' ? req.query.t : '';
  const normalized = reference.toUpperCase();
  const orderDetail = normalized ? await getOrderDetail(normalized) : null;
  if (!normalized || !hasOrderAccess(orderDetail, req.user, token, normalized)) {
    res.status(404).json({
      error: { code: 'NOT_FOUND', message: 'We couldn’t find an order with those details.' },
    });
    return;
  }

  const status = reference ? await confirmPayment(reference) : 'not_found';
  const order = status === 'not_found' ? null : await getOrderSummary(normalized);

  res.json({
    meta: { accessToken: signOrderToken(normalized) },
    data: {
      status,
      order: order && {
        reference: order.reference,
        email: maskEmail(order.email),
        currency: order.currency,
        subtotal: order.subtotal,
        deliveryFee: order.deliveryFee,
        discount: order.discount,
        total: order.total,
        items: order.items,
      },
    },
  });
}