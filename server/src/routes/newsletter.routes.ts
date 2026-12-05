import { Router } from 'express';
import { joinNewsletter } from '../controllers/newsletter.controller';
import { rateLimit } from '../middleware/rateLimit';

const router = Router();
router.post('/',  rateLimit({
    name: "join-newsletter",
    limit: 5,
    windowSeconds: 3600,
    key: (req) => req.ip ?? "unknown",
  }), joinNewsletter);

export default router;