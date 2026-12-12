import { z } from 'zod';

export const reviewSchema = z.object({
  productId: z.number().int().positive(),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional().transform((t) => t || null), // blank means none
  body: z.string().trim().min(10, 'Write at least 10 characters').max(2000),
});

export type ReviewInput = z.infer<typeof reviewSchema>;
