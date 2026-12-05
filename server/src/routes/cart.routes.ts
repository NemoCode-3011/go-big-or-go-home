import { Router } from 'express';
import { getCart, mergeCart, quoteCart, saveCart } from '../controllers/cart.controller';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { cartSyncSchema, quoteSchema } from '../validators/cart.validator';

const router = Router();

router.post('/quote', validate(quoteSchema), quoteCart);
router.get('/', requireAuth, getCart);
router.put('/', requireAuth, validate(cartSyncSchema), saveCart);
router.post('/merge', requireAuth, validate(cartSyncSchema), mergeCart);

export default router;