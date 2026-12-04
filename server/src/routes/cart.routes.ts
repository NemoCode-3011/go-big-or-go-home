import { Router } from 'express';
import { quoteCart } from '../controllers/cart.controller';
import { validate } from '../middleware/validate';
import { quoteSchema } from '../validators/cart.validator';

const router = Router();

// Middleware chain: validate runs first, then quoteCart (only if the body is valid)
router.post('/quote', validate(quoteSchema), quoteCart);

export default router;