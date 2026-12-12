import type { Request, Response } from 'express';
import { findWishlistProducts, getWishlistIds, mergeWishlist, replaceWishlist } from '../models/wishlist.model';
import type { WishlistInput } from '../validators/wishlist.validator';

// Cards for a list of ids. Public, because guests keep their wishlist in the browser.
export async function wishlistProducts(req: Request, res: Response) {
  res.json({ data: await findWishlistProducts((req.body as WishlistInput).productIds) });
}

// The signed-in customer's saved ids
export async function getWishlist(req: Request, res: Response) {
  res.json({ data: await getWishlistIds(req.user!.id) });
}

// Replace the saved list with the browser's
export async function saveWishlist(req: Request, res: Response) {
  await replaceWishlist(req.user!.id, (req.body as WishlistInput).productIds);
  res.json({ data: await getWishlistIds(req.user!.id) });
}

// Add a guest's list into the saved one (on sign-in)
export async function mergeIntoWishlist(req: Request, res: Response) {
  await mergeWishlist(req.user!.id, (req.body as WishlistInput).productIds);
  res.json({ data: await getWishlistIds(req.user!.id) });
}
