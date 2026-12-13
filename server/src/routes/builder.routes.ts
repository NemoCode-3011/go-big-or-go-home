import { Router } from 'express';
import { checkSetupBuild, suggestSetupBuild } from '../controllers/builder.controller';
import { rateLimit } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import { buildCheckSchema, suggestSchema } from '../validators/builder.validator';

const router = Router();

// Called as people build, so the limit is generous: it only stops runaway scripts
router.post(
  '/check',
  rateLimit({ name: 'builder', limit: 120, windowSeconds: 60, key: (req) => req.ip ?? 'unknown' }),
  validate(buildCheckSchema),
  checkSetupBuild,
);

// Each one costs an AI call, so five an hour per person (signed-in customers counted by account)
router.post(
  '/suggest',
  rateLimit({
    name: 'builder-suggest',
    limit: 5,
    windowSeconds: 3600,
    key: (req) => (req.user ? `user:${req.user.id}` : `ip:${req.ip ?? 'unknown'}`),
  }),
  validate(suggestSchema),
  suggestSetupBuild,
);

export default router;
