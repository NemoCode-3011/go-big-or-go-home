import { Router } from 'express';
import { getWishlist, mergeIntoWishlist, saveWishlist, wishlistProducts } from '../controllers/wishlist.controller';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { wishlistSchema } from '../validators/wishlist.validator';

const router = Router();

router.post('/products', validate(wishlistSchema), wishlistProducts);
router.get('/', requireAuth, getWishlist);
router.put('/', requireAuth, validate(wishlistSchema), saveWishlist);
router.post('/merge', requireAuth, validate(wishlistSchema), mergeIntoWishlist);

export default router;
