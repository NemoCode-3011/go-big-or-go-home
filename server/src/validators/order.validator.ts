import { z } from 'zod';

export const orderLookupSchema = z.object({
  reference: z.string().trim().toUpperCase().max(20),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
});