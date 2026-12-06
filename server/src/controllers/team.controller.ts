import type { Request, Response } from 'express';
import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { withTransaction } from '../database/db';
import {
  countOwnersLocked,
  createInvite,
  findOpenInviteByHash,
  findOpenInvites,
  findStaff,
  findUserForStaff,
  markInviteAccepted,
  revokeInvite,
  setUserRole,
} from '../models/admin.model';
import { logAdminAction } from '../models/audit.model';
import { sendStaffAccessEmail, sendStaffInviteEmail } from '../services/email.service';
import { createVerifiedUser, findUserByEmail } from '../models/user.model';
import { startSession } from '../services/session.service';
import { hashPassword } from '../utils/password';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
const fail = (res: Response, status: number, code: string, message: string) =>
  res.status(status).json({ error: { code, message } });

export async function listTeam(_req: Request, res: Response) {
  const [staff, invites] = await Promise.all([findStaff(), findOpenInvites()]);
  res.json({ data: { staff, invites } });
}

const addSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  role: z.enum(['owner', 'manager', 'support']),
});

// Add someone by email. A verified account gets the role straight away; anyone else gets an invite.
// Only verified accounts get instant access: otherwise someone could sign up with your manager's
// email address before they do, never verify it, and be handed staff access.
export async function addStaff(req: Request, res: Response) {
  const parsed = addSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, 'VALIDATION_ERROR', 'Enter a valid email and role.');
  const { email, role } = parsed.data;
  const actorId = req.user!.id;

  const result = await withTransaction(async (db) => {
    const actor = await findUserForStaff(db, { id: actorId });
    const existing = await findUserForStaff(db, { email });

    if (existing?.verified) {
      if (existing.role === role) return { kind: 'unchanged' as const };
      if (existing.role === 'owner' && role !== 'owner' && (await countOwnersLocked(db)) <= 1) {
        return { kind: 'last_owner' as const };
      }
      await setUserRole(db, existing.id, role);
      await logAdminAction({ userId: actorId, action: 'team.role_changed', entityType: 'user', entityId: existing.id, details: { email, from: existing.role, to: role } }, db);
      return { kind: 'granted' as const, user: existing };
    }

    const token = randomBytes(32).toString('base64url');
    const inviteId = await createInvite(db, { email, role, tokenHash: sha256(token), invitedBy: actorId });
    await logAdminAction({ userId: actorId, action: 'team.invited', entityType: 'invite', entityId: inviteId, details: { email, role } }, db);
    return { kind: 'invited' as const, token, inviterName: actor?.firstName ?? 'The store owner' };
  });

  if (result.kind === 'last_owner') return fail(res, 409, 'LAST_OWNER', 'The shop needs at least one owner.');
  if (result.kind === 'unchanged') return res.json({ data: { status: 'unchanged' } });

  // Emails go out after the transaction has committed, so nobody gets an email about a change that was rolled back
  if (result.kind === 'granted') {
    await sendStaffAccessEmail(email, result.user.firstName, role).catch((err) => console.error('Staff access email failed', err));
    return res.json({ data: { status: 'granted' } });
  }
  await sendStaffInviteEmail(email, role, result.inviterName, result.token).catch((err) => console.error('Staff invite email failed', err));
  res.status(201).json({ data: { status: 'invited' } });
}

const roleSchema = z.object({ role: z.enum(['owner', 'manager', 'support', 'customer']) });

// Change someone's role. 'customer' means removing their staff access.
export async function changeRole(req: Request, res: Response) {
  const userId = Number(req.params.userId);
  const parsed = roleSchema.safeParse(req.body);
  if (!Number.isInteger(userId) || !parsed.success) return fail(res, 400, 'VALIDATION_ERROR', 'Choose a valid role.');
  const { role } = parsed.data;
  const actorId = req.user!.id;

  const outcome = await withTransaction(async (db) => {
    const target = await findUserForStaff(db, { id: userId });
    if (!target || target.role === 'customer') return 'not_found';
    if (target.role === role) return 'unchanged';
    if (target.role === 'owner' && (await countOwnersLocked(db)) <= 1) return 'last_owner';

    await setUserRole(db, userId, role);
    await logAdminAction(
      { userId: actorId, action: role === 'customer' ? 'team.removed' : 'team.role_changed', entityType: 'user', entityId: userId, details: { email: target.email, from: target.role, to: role } },
      db,
    );
    return 'ok';
  });

  if (outcome === 'not_found') return fail(res, 404, 'NOT_FOUND', 'Staff member not found.');
  if (outcome === 'last_owner') return fail(res, 409, 'LAST_OWNER', 'The shop needs at least one owner.');
  res.json({ data: { status: outcome } });
}

export async function cancelInvite(req: Request, res: Response) {
  const id = Number(req.params.inviteId);
  if (!Number.isInteger(id) || !(await revokeInvite(id))) return fail(res, 404, 'NOT_FOUND', 'Invite not found.');
  await logAdminAction({ userId: req.user!.id, action: 'team.invite_cancelled', entityType: 'invite', entityId: id });
  res.json({ data: { status: 'cancelled' } });
}

// The invited person opens the link while signed in. Their account's email has to match the
// invite and be verified, so a forwarded or leaked link is useless to anyone else.
export async function acceptInvite(req: Request, res: Response) {
  const token = typeof req.body?.token === 'string' ? req.body.token : '';
  const userId = req.user!.id;

  const outcome = await withTransaction(async (db) => {
    const invite = token ? await findOpenInviteByHash(db, sha256(token)) : null;
    if (!invite) return { kind: 'invalid' as const };
    const user = await findUserForStaff(db, { id: userId });
    if (!user || user.email !== invite.email) return { kind: 'wrong_account' as const, email: invite.email };
       // They opened a link we emailed to this address, which proves they own it
    if (!user.verified) await db.query(`UPDATE users SET email_verified_at = now(), updated_at = now() WHERE id = $1`, [userId]);

    await setUserRole(db, userId, invite.role);
    await markInviteAccepted(db, invite.id);
    await logAdminAction({ userId, action: 'team.invite_accepted', entityType: 'invite', entityId: invite.id, details: { role: invite.role } }, db);
    return { kind: 'ok' as const, role: invite.role };
  });

  if (outcome.kind === 'invalid') return fail(res, 404, 'INVITE_INVALID', 'This invite link has expired or has already been used.');
  if (outcome.kind === 'wrong_account') return fail(res, 403, 'WRONG_ACCOUNT', `This invite is for ${outcome.email}. Sign in with that account to accept it.`);
}

// The invite page asks what the link is for before showing anything. Public: the token is the key.
export async function previewInvite(req: Request, res: Response) {
  const token = typeof req.query.token === 'string' ? req.query.token : '';
  const invite = token ? await withTransaction((db) => findOpenInviteByHash(db, sha256(token))) : null;
  if (!invite) return fail(res, 404, 'INVITE_INVALID', 'This invite link has expired or has already been used.');

  const hasAccount = Boolean(await findUserByEmail(invite.email));
  res.json({ data: { email: invite.email, role: invite.role, hasAccount } });
}

const signupSchema = z.object({
  token: z.string().min(1),
  firstName: z.string().trim().min(1).max(50),
  lastName: z.string().trim().min(1).max(50),
  password: z.string().min(8).max(200),
});

// Someone with no account accepts the invite by creating one, right there on the invite page.
// The account, role, invite and audit entry are saved together, or not at all.
export async function signupFromInvite(req: Request, res: Response) {
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, 'VALIDATION_ERROR', 'Fill in your name and a password of at least 8 characters.');
  const { token, firstName, lastName, password } = parsed.data;

  // Hashing is slow on purpose, so do it before the transaction starts holding anything open
  const passwordHash = await hashPassword(password);

  const outcome = await withTransaction(async (db) => {
    const invite = await findOpenInviteByHash(db, sha256(token));
    if (!invite) return { kind: 'invalid' as const };
    if (await findUserForStaff(db, { email: invite.email })) return { kind: 'has_account' as const };

    const user = await createVerifiedUser(db, { firstName, lastName, email: invite.email, passwordHash, role: invite.role as 'owner' | 'manager' | 'support' });
    await markInviteAccepted(db, invite.id);
    await logAdminAction({ userId: user.id, action: 'team.invite_accepted', entityType: 'invite', entityId: invite.id, details: { role: invite.role, newAccount: true } }, db);
    return { kind: 'ok' as const, user };
  });

  if (outcome.kind === 'invalid') return fail(res, 404, 'INVITE_INVALID', 'This invite link has expired or has already been used.');
  if (outcome.kind === 'has_account') return fail(res, 409, 'ACCOUNT_EXISTS', 'You already have an account. Sign in to accept the invite.');

  await startSession(req, res, outcome.user.id); // signed in straight away, like a normal sign-up
  res.status(201).json({ data: { role: outcome.user.role } });
}