import { Router } from 'express';
import { checkSetupBuild } from '../controllers/builder.controller';
import { rateLimit } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import { buildCheckSchema } from '../validators/builder.validator';

const router = Router();

// Called as people build, so the limit is generous: it only stops runaway scripts
router.post(
  '/check',
  rateLimit({ name: 'builder', limit: 120, windowSeconds: 60, key: (req) => req.ip ?? 'unknown' }),
  validate(buildCheckSchema),
  checkSetupBuild,
);

export default router;
