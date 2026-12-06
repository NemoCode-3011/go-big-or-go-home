import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permissions';
import { getAdminMe } from '../controllers/admin.controller';

const router = Router();

router.use(requireAuth); // must be signed in for anything under /admin

// Every staff role has overview.view, so this doubles as "are you staff at all?"
router.get('/me', requirePermission('overview.view'), getAdminMe);

export default router;