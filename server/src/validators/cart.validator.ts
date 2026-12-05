import { z } from "zod";

// The shape the quote endpoint accepts
export const quoteSchema = z.object({
  items: z
    .array(
      z.object({
        variantId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(10),
      }),
    )
    .max(50),
});

// z.infer turns the schema into a TypeScript type, so the rule is written once
export type QuoteInput = z.infer<typeof quoteSchema>;

export const cartSyncSchema = z.object({
  items: z
    .array(
      z.object({
        variantId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(10),
        priceKoboAtAdd: z.number().int().min(0),
      }),
    )
    .max(50),
});

export type CartSyncInput = z.infer<typeof cartSyncSchema>;
