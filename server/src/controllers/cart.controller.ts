import type { Request, Response } from 'express';
import { buildQuote } from '../services/cart.service';
import type { QuoteInput } from '../validators/cart.validator';

export async function quoteCart(req: Request, res: Response) {
  const { items } = req.body as QuoteInput;
  res.json({ data: await buildQuote(items) });
}