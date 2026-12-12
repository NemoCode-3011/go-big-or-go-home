import { describe, expect, it } from 'vitest';
import { PERMISSIONS, can } from '../../src/utils/permissions';

describe('staff permissions', () => {
  it('lets the owner do everything', () => {
    for (const permission of PERMISSIONS) expect(can('owner', permission)).toBe(true);
  });

  it('keeps team, money decisions and the audit log away from managers', () => {
    expect(can('manager', 'products.write')).toBe(true);
    expect(can('manager', 'payments.view')).toBe(true);
    expect(can('manager', 'team.manage')).toBe(false);
    expect(can('manager', 'payments.write')).toBe(false);
    expect(can('manager', 'audit.view')).toBe(false);
  });

  it('limits support to orders and looking at products', () => {
    const allowed = PERMISSIONS.filter((p) => can('support', p));
    expect(allowed).toEqual(['overview.view', 'orders.view', 'orders.write', 'products.view']);
  });

  it('gives customers and unknown roles nothing', () => {
    for (const role of ['customer', '', undefined, null, 'OWNER', 'toString']) {
      for (const permission of PERMISSIONS) expect(can(role, permission)).toBe(false);
    }
  });
});
