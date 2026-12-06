export type StaffRole = 'owner' | 'manager' | 'support';

export type Permission =
  | 'overview.view' | 'orders.view' | 'orders.write' | 'products.view' | 'products.write'
  | 'inventory.write' | 'promotions.write' | 'campaigns.write' | 'payments.view'
  | 'payments.write' | 'newsletter.view' | 'team.manage' | 'audit.view';

export type AdminMe = { role: StaffRole; permissions: Permission[] };

export type Overview = {
  today: { orders: number; revenueKobo: number | null };      // revenue is null for roles that can't see money
  days: { day: string; orders: number; revenueKobo: number | null }[];
  attention: { toShip: number; openPaymentIssues: number; lowStock: number };
  lowStock: { variantId: number; productName: string; variantName: string; sku: string; slug: string; stock: number; threshold: number }[];
  latestOrders: { reference: string; customerName: string; totalKobo: number; paymentStatus: string; fulfilmentStatus: string; createdAt: string }[];
  newsletter: { newThisWeek: number } | null;
};

export type StaffMember = { id: number; email: string; firstName: string; lastName: string; role: StaffRole; createdAt: string };
export type StaffInvite = { id: number; email: string; role: StaffRole; expiresAt: string; createdAt: string };