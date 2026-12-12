import { z } from 'zod';

// A list of product ids, newest first. 100 is plenty for a wishlist and keeps requests small.
export const wishlistSchema = z.object({
  productIds: z.array(z.number().int().positive()).max(100),
});

export type WishlistInput = z.infer<typeof wishlistSchema>;
