import type { Request, Response } from "express";
import { buildQuote } from "../services/cart.service";
import type { QuoteInput } from "../validators/cart.validator";
import {
  getSavedCart,
  mergeIntoSavedCart,
  replaceSavedCart,
} from "../models/cart.model";
import type { CartSyncInput } from "../validators/cart.validator";

export async function quoteCart(req: Request, res: Response) {
  const { items, ...options } = req.body as QuoteInput; // "...options" = everything except items
  res.json({ data: await buildQuote(items, options) });
}

//  the signed-in user's saved bag
export async function getCart(req: Request, res: Response) {
  res.json({ data: await getSavedCart(req.user!.id) });
}

//  replace the saved bag
export async function saveCart(req: Request, res: Response) {
  await replaceSavedCart(req.user!.id, (req.body as CartSyncInput).items);
  res.json({ data: await getSavedCart(req.user!.id) });
}

//  add a guest bag into the saved bag (on sign-in)
export async function mergeCart(req: Request, res: Response) {
  await mergeIntoSavedCart(req.user!.id, (req.body as CartSyncInput).items);
  res.json({ data: await getSavedCart(req.user!.id) });
}
