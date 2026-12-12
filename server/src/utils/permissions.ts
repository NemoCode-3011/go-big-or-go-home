// Everything a staff member might be allowed to do in the admin.
export const PERMISSIONS = [
  'overview.view',
  'orders.view',
  'orders.write',      // mark shipped/delivered, handle returns and problems
  'products.view',
  'products.write',
  'inventory.write',
  'promotions.write',  // discount codes
  'campaigns.write',   // banners and seasonal themes
  'payments.view',     // payment problems
  'payments.write',    // resolve payment problems
  'newsletter.view',
  'reviews.moderate', // approve or reject product reviews
  'team.manage',       // add, change and remove staff
  'audit.view',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

// What each role can do. Changing what a manager can do later is a one-line edit here.
export const ROLE_PERMISSIONS = {
  owner: [...PERMISSIONS],
  manager: [
    'overview.view',
    'orders.view',
    'orders.write',
    'products.view',
    'products.write',
    'inventory.write',
    'promotions.write',
    'campaigns.write',
    'payments.view',
    'newsletter.view',
    'reviews.moderate',
  ],
  support: ['overview.view', 'orders.view', 'orders.write', 'products.view'],
} satisfies Record<string, readonly Permission[]>;

export type StaffRole = keyof typeof ROLE_PERMISSIONS;

// Object.hasOwn, not `in`: `in` also matches built-ins like 'toString'
export const isStaffRole = (role: unknown): role is StaffRole =>
  typeof role === 'string' && Object.hasOwn(ROLE_PERMISSIONS, role);

export function can(role: unknown, permission: Permission) {
  return isStaffRole(role) && (ROLE_PERMISSIONS[role] as readonly Permission[]).includes(permission);
}