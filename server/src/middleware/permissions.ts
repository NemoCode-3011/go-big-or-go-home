import type { NextFunction, Request, Response } from 'express';
import { pool } from '../database/db';
import { can, type Permission } from '../utils/permissions';

// Lets a request through only if the signed-in user's role allows `permission`.
// The role is read fresh from the database on every admin request, so removing someone's
// access takes effect on their very next click, even if they're still signed in.
// Anyone not allowed gets a plain 404, so the admin API doesn't reveal that it exists.
export function requirePermission(permission: Permission) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const userId = req.user?.id;
    const { rows } = userId
      ? await pool.query<{ role: string }>('SELECT role FROM users WHERE id = $1', [userId])
      : { rows: [] };
    const role = rows[0]?.role;

    if (!can(role, permission)) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found' } });
      return;
    }
    res.locals.staffRole = role; // handy for controllers that want to know who's acting
    next();
  };
}