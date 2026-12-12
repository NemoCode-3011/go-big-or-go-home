import { Router } from 'express';
import { myReviewEligibility, productReviews, submitReview } from '../controllers/review.controller';
import { requireAuth } from '../middleware/auth';
import { rateLimit } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import { reviewSchema } from '../validators/review.validator';

const router = Router();

router.get('/', productReviews);
router.get('/eligibility', requireAuth, myReviewEligibility);
router.post(
  '/',
  requireAuth,
  // Ten an hour is plenty for real customers and stops anyone flooding the queue
  rateLimit({ name: 'reviews', limit: 10, windowSeconds: 3600, key: (req) => String(req.user!.id) }),
  validate(reviewSchema),
  submitReview,
);

export default router;
