import type { Request, Response } from 'express';
import { ROLE_PERMISSIONS, can, type StaffRole } from '../utils/permissions';
import { findOverview } from '../models/admin.model';
import { findAdminBadges } from '../models/problem.model';

// Tells the admin app who you are and what you can do, so it can show only those sections
export function getAdminMe(_req: Request, res: Response) {
  const role = res.locals.staffRole as StaffRole;
  res.json({ data: { role, permissions: ROLE_PERMISSIONS[role] } });
}

// Support staff see the work (orders to ship, low stock) but not the money or the mailing list
export async function getOverview(_req: Request, res: Response) {
  const role = res.locals.staffRole as StaffRole;
  const overview = await findOverview();
  const seesMoney = can(role, 'payments.view');

  res.json({
    data: {
      ...overview,
      today: seesMoney ? overview.today : { orders: overview.today.orders, revenueKobo: null },
      days: seesMoney ? overview.days : overview.days.map((d) => ({ ...d, revenueKobo: null })),
      newsletter: can(role, 'newsletter.view') ? overview.newsletter : null,
    },
  });
}



// The numbers in the sidebar. Each count only for roles that can act on it.
export async function getBadges(_req: Request, res: Response) {
  const role = res.locals.staffRole as StaffRole;
  const badges = await findAdminBadges();
  res.json({
    data: {
      ...badges,
      paymentIssues: can(role, 'payments.view') ? badges.paymentIssues : 0,
      reviews: can(role, 'reviews.moderate') ? badges.reviews : 0,
    },
  });
}
