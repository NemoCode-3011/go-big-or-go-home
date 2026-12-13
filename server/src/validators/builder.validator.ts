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
