import { Router, type NextFunction, type Request, type Response } from 'express';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permissions';
import { getAdminMe, getOverview } from '../controllers/admin.controller';
import {
  acceptInvite,
  addStaff,
  cancelInvite,
  changeRole,
  listTeam,
  previewInvite,
  signupFromInvite,
} from '../controllers/team.controller';

const router = Router();

// Public invite routes. The token in the link is the key, so these come before requireAuth.
// Rate limited because they check tokens and can create accounts.
const inviteLimit = 10;
const inviteWindowMs = 15 * 60_000;
const inviteRequests = new Map<string, { count: number; resetAt: number }>();

const inviteLimiter = (req: Request, res: Response, next: NextFunction) => {
  const now = Date.now();
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  let entry = inviteRequests.get(key);

  if (!entry || now >= entry.resetAt) {
    entry = { count: 0, resetAt: now + inviteWindowMs };
    inviteRequests.set(key, entry);
  }

  entry.count += 1;
  if (entry.count > inviteLimit) {
    res.status(429).json({ message: 'Too many requests. Please try again later.' });
    return;
  }

  next();
};

router.get('/invites/preview', inviteLimiter, previewInvite);
router.post('/invites/signup', inviteLimiter, signupFromInvite);

router.use(requireAuth); // everything below needs a signed-in account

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