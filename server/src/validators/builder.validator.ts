import { z } from 'zod';
import { SLOT_DEFS, type SlotKey } from '../services/builder.rules';

const SLOT_KEYS = Object.keys(SLOT_DEFS) as [SlotKey, ...SlotKey[]];

export const buildCheckSchema = z.object({
  base: z.enum(['console', 'pc']),
  complete: z.boolean(),
  picks: z
    .array(
      z.object({
        slot: z.enum(SLOT_KEYS),
        variantId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(10).default(1),
      }),
    )
    .max(30),
});

export type BuildCheckInput = z.infer<typeof buildCheckSchema>;

export const suggestSchema = z.object({
  base: z.enum(['console', 'pc']),
  complete: z.boolean(),
  request: z.string().trim().min(3, 'Tell us a bit about what you want').max(300, 'Keep it under 300 characters'),
});

export type SuggestInput = z.infer<typeof suggestSchema>;
