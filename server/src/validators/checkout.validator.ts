import { z } from 'zod';
import { addressSchema } from './account.validator';

export const checkoutSchema = z.object({
  idempotencyKey: z.string().uuid(),
  items: z
    .array(z.object({ variantId: z.number().int().positive(), quantity: z.number().int().min(1).max(10) }))
    .min(1)
    .max(50),
  currency: z.string().trim().toUpperCase().length(3),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  address: addressSchema.omit({ isDefault: true }),
  discountCode: z.string().trim().toUpperCase().max(40).optional(),
  expectedTotal: z.number().int().min(0), // the total the shopper saw, in the charged currency
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;