import type { Request, Response } from 'express';
import { ROLE_PERMISSIONS, type StaffRole } from '../utils/permissions';

// Tells the admin app who you are and what you can do, so it can show only those sections
export function getAdminMe(_req: Request, res: Response) {
  const role = res.locals.staffRole as StaffRole;
  res.json({ data: { role, permissions: ROLE_PERMISSIONS[role] } });
}