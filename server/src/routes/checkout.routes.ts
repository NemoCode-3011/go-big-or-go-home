import { Router } from 'express';
import { createCheckout, getCheckoutResult } from '../controllers/checkout.controller';
import { rateLimit } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import { checkoutSchema } from '../validators/checkout.validator';

const router = Router();

router.post(
  '/',
  rateLimit({ name: 'checkout', limit: 10, windowSeconds: 600, key: (req) => req.ip ?? 'unknown' }),
  validate(checkoutSchema),
  createCheckout,
);
router.get(
  '/result',
  rateLimit({ name: 'checkout-result', limit: 30, windowSeconds: 900, key: (req) => req.ip ?? 'unknown' }),
  getCheckoutResult,
);

export default router;