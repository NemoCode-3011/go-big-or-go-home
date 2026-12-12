import { randomUUID } from 'node:crypto';
import { pool } from '../../src/database/db';
import type { CheckoutInput } from '../../src/validators/checkout.validator';

// Easy-to-check prices, in kobo: a ₦100,000 console and ₦2,000 Lagos delivery
export const PRICE_KOBO = 100_000_00;
export const LAGOS_FEE_KOBO = 2_000_00;

// Empties every table these tests write to, so each test starts from nothing
export async function resetDatabase() {
  await pool.query(
    'TRUNCATE categories, brands, currencies, delivery_zones, discounts, orders, users RESTART IDENTITY CASCADE',
  );
}

// The smallest store that can take an order: naira, Lagos delivery and one product in stock
export async function seedStore({ stock }: { stock: number }) {
  await pool.query(
    `INSERT INTO currencies (code, name, symbol, ngn_per_unit, can_charge) VALUES ('NGN', 'Naira', '₦', 1, true)`,
  );
  await pool.query(
    `INSERT INTO delivery_zones (name, states, fee_kobo, min_days, max_days) VALUES ('Lagos', '{Lagos}', $1, 1, 2)`,
    [LAGOS_FEE_KOBO],
  );
  const { rows: [category] } = await pool.query<{ id: number }>(
    `INSERT INTO categories (name, slug) VALUES ('Consoles', 'consoles') RETURNING id`,
  );
  const { rows: [product] } = await pool.query<{ id: number }>(
    `INSERT INTO products (category_id, name, slug, status) VALUES ($1, 'Test Console', 'test-console', 'published') RETURNING id`,
    [category.id],
  );
  const { rows: [variant] } = await pool.query<{ id: number }>(
    `INSERT INTO product_variants (product_id, sku, name, price_kobo, is_default) VALUES ($1, 'TEST-1', 'Standard', $2, true) RETURNING id`,
    [product.id, PRICE_KOBO],
  );
  await pool.query(`INSERT INTO inventory (variant_id, quantity_on_hand) VALUES ($1, $2)`, [variant.id, stock]);
  return { variantId: variant.id };
}

// A staff member to act as, for things the audit log records
export async function addStaff(role: 'owner' | 'manager' | 'support' = 'owner') {
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO users (email, password_hash, first_name, last_name, role) VALUES ($1, 'not-a-real-hash', 'Test', 'Staff', $2) RETURNING id`,
    [`${role}@example.com`, role],
  );
  return rows[0].id;
}

export async function addDiscount(code: string, { percent, usageLimit }: { percent: number; usageLimit?: number }) {
  await pool.query(`INSERT INTO discounts (code, type, value, usage_limit) VALUES ($1, 'percentage', $2, $3)`, [
    code,
    percent,
    usageLimit ?? null,
  ]);
}

// A checkout as the browser would send it, after validation. Each call gets its own idempotency key.
export function checkoutInput(variantId: number, overrides: Partial<CheckoutInput> = {}): CheckoutInput {
  return {
    idempotencyKey: randomUUID(),
    items: [{ variantId, quantity: 1 }],
    currency: 'NGN',
    email: 'buyer@example.com',
    address: { fullName: 'Ada Buyer', phone: '08031234567', line1: '1 Test Street', line2: null, city: 'Ikeja', state: 'Lagos' },
    expectedTotal: PRICE_KOBO + LAGOS_FEE_KOBO,
    ...overrides,
  };
}

// Small read helpers, so the tests say what they check rather than how
export async function count(sql: string, params: unknown[] = []) {
  const { rows } = await pool.query<{ n: number }>(`SELECT COUNT(*)::int AS n FROM ${sql}`, params);
  return rows[0].n;
}

export async function stockOnHand(variantId: number) {
  const { rows } = await pool.query<{ n: number }>(`SELECT quantity_on_hand AS n FROM inventory WHERE variant_id = $1`, [variantId]);
  return rows[0].n;
}

export async function heldStock(variantId: number) {
  const { rows } = await pool.query<{ n: number }>(
    `SELECT COALESCE(SUM(quantity), 0)::int AS n FROM stock_reservations WHERE variant_id = $1 AND status = 'active'`,
    [variantId],
  );
  return rows[0].n;
}

export async function orderStatus(reference: string) {
  const { rows } = await pool.query<{ payment: string; fulfilment: string }>(
    `SELECT payment_status AS payment, fulfilment_status AS fulfilment FROM orders WHERE reference = $1`,
    [reference],
  );
  return rows[0];
}
