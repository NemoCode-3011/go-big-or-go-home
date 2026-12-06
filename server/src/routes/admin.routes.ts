import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permissions';
import { getAdminMe, getOverview } from '../controllers/admin.controller';
import { acceptInvite, addStaff, cancelInvite, changeRole, listTeam } from '../controllers/team.controller';

const router = Router();

router.use(requireAuth); // must be signed in for anything under /admin

// Accepting an invite only needs a signed-in account: you're not staff until it succeeds
router.post('/invites/accept', acceptInvite);

// Every staff role has overview.view, so /me doubles as "are you staff at all?"
router.get('/me', requirePermission('overview.view'), getAdminMe);
router.get('/overview', requirePermission('overview.view'), getOverview);

router.get('/team', requirePermission('team.manage'), listTeam);
router.post('/team', requirePermission('team.manage'), addStaff);
router.patch('/team/:userId', requirePermission('team.manage'), changeRole);
router.delete('/team/invites/:inviteId', requirePermission('team.manage'), cancelInvite);

export default router;