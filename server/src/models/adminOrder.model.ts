import type { PoolClient } from 'pg';
import { pool } from '../database/db';
import type { OrderAddress } from './order.model';

export const ORDER_TABS = ['to_ship', 'shipped', 'delivered', 'cancelled', 'all'] as const;
export type OrderTab = (typeof ORDER_TABS)[number];

//"To ship" is the daily queue: paid, is not sent yet.
const TAB_WHERE: Record<OrderTab, string> = {
  to_ship: `o.payment_status = 'successful' AND o.fulfilment_status = 'processing'`,
  shipped: `o.fulfilment_status = 'shipped'`,
  delivered: `o.fulfilment_status = 'delivered'`,
  cancelled: `o.fulfilment_status = 'cancelled'`,
  all: 'TRUE',
};

export type AdminOrderRow = {
  reference: string;
  customerName: string;
  email: string;
  createdAt: Date;
  totalKobo: number;
  itemCount: number;
  paymentStatus: string;
  fulfilmentStatus: string;
  
};

export async function findAdminOrders(opts: { tab: OrderTab; q: string; page: number; pageSize: number }) {
  const params: unknown[] = [];
  let where = TAB_WHERE[opts.tab];

  if (opts.q) {
    params.push(`%${opts.q}%`);
    const p = `$${params.length}`;
    where += ` AND (o.reference ILIKE ${p} OR o.email ILIKE ${p} OR o.customer_name ILIKE ${p})`;
  }

  // The shipping queue goes oldest first, so nobody waits longest. Everything else is newest first.
  const orderBy = opts.tab === 'to_ship' ? 'o.paid_at ASC' : 'o.created_at DESC';
  params.push(opts.pageSize, (opts.page - 1) * opts.pageSize);

  const { rows } = await pool.query<AdminOrderRow & { totalCount: number }>(
    `
    SELECT o.reference, o.customer_name AS "customerName", o.email, o.created_at AS "createdAt",
           o.total_kobo AS "totalKobo",
           (SELECT COALESCE(SUM(quantity), 0)::int FROM order_items WHERE order_id = o.id) AS "itemCount",
           o.payment_status AS "paymentStatus", o.fulfilment_status AS "fulfilmentStatus",
           COUNT(*) OVER ()::int AS "totalCount"
    FROM orders o
    WHERE ${where}
    ORDER BY ${orderBy}
    LIMIT $${params.length - 1} OFFSET $${params.length}
    `,
    params,
  );

  const total = rows[0]?.totalCount ?? 0;
  return { orders: rows.map(({ totalCount, ...row }) => row), total };
}

// Little numbers on the tabs, e.g. "To ship 3"
export async function findOrderTabCounts() {
  const { rows } = await pool.query<{ toShip: number; shipped: number }>(`
    SELECT COUNT(*) FILTER (WHERE payment_status = 'successful' AND fulfilment_status = 'processing')::int AS "toShip",
           COUNT(*) FILTER (WHERE fulfilment_status = 'shipped')::int AS "shipped"
    FROM orders
  `);
  return rows[0];
}

export type AdminOrderDetail = {
  id: number;
  reference: string;
  createdAt: Date;
  email: string;
  customerName: string;
  phone: string;
  deliveryAddress: OrderAddress;
  deliveryZone: string;
  currency: string;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  totalKobo: number;
  discountCode: string | null;
  paymentStatus: string;
  paymentReference: string | null;
  fulfilmentStatus: string;
  courier: string | null;
  trackingReference: string | null;
  paidAt: Date | null;
  shippedAt: Date | null;
  deliveredAt: Date | null;
  cancelledAt: Date | null;
  items: { productName: string; variantName: string; sku: string; quantity: number; unitPrice: number; lineTotal: number; imageUrl: string | null }[];
  cancelledByCustomer: boolean;
};

export async function findAdminOrder(reference: string) {
  const { rows } = await pool.query<AdminOrderDetail>(
    `
    SELECT o.id, o.reference, o.created_at AS "createdAt", o.email, o.customer_name AS "customerName", o.phone,
           o.delivery_address AS "deliveryAddress", o.delivery_zone AS "deliveryZone",
           o.currency, o.subtotal, o.delivery_fee AS "deliveryFee", o.discount, o.total, o.total_kobo AS "totalKobo",
           o.discount_code AS "discountCode", o.payment_status AS "paymentStatus",
           (SELECT reference FROM payments WHERE order_id = o.id ORDER BY id DESC LIMIT 1) AS "paymentReference",
           o.fulfilment_status AS "fulfilmentStatus", o.courier, o.tracking_reference AS "trackingReference",
           o.paid_at AS "paidAt", o.shipped_at AS "shippedAt", o.delivered_at AS "deliveredAt", o.cancelled_at AS "cancelledAt",o.cancelled_by_customer AS "cancelledByCustomer",
           COALESCE(json_agg(json_build_object(
             'productName', i.product_name, 'variantName', i.variant_name, 'sku', i.sku, 'quantity', i.quantity,
             'unitPrice', i.unit_price, 'lineTotal', i.line_total, 'imageUrl', i.image_url
           ) ORDER BY i.id) FILTER (WHERE i.id IS NOT NULL), '[]') AS items
    FROM orders o
    LEFT JOIN order_items i ON i.order_id = o.id
    WHERE o.reference = $1
    GROUP BY o.id
    `,
    [reference],
  );
  return rows[0] ?? null;
}

// Who did what to this order, from the audit log
export async function findOrderHistory(orderId: number) {
  const { rows } = await pool.query<{ action: string; details: Record<string, unknown> | null; createdAt: Date; staffName: string | null }>(
    `
    SELECT a.action, a.details, a.created_at AS "createdAt",
           u.first_name || ' ' || u.last_name AS "staffName"
    FROM admin_actions a
    LEFT JOIN users u ON u.id = a.user_id
    WHERE a.entity_type = 'order' AND a.entity_id = $1
    ORDER BY a.created_at
    `,
    [orderId],
  );
  return rows;
}

// ---------- Changing an order (always inside a transaction) ----------

export type LockedOrder = {
  id: number;
  email: string;
  customerName: string;
  currency: string;
  total: number;
  paymentStatus: string;
  fulfilmentStatus: string;
};

// FOR UPDATE: if two staff click at the same moment, the second waits, then sees the new status
export async function lockOrder(db: PoolClient, reference: string) {
  const { rows } = await db.query<LockedOrder>(
    `
    SELECT id, email, customer_name AS "customerName", currency, total,
           payment_status AS "paymentStatus", fulfilment_status AS "fulfilmentStatus"
    FROM orders WHERE reference = $1
    FOR UPDATE
    `,
    [reference],
  );
  return rows[0] ?? null;
}

export async function markShipped(db: PoolClient, orderId: number, courier: string, trackingReference: string) {
  await db.query(
    `
    UPDATE orders SET fulfilment_status = 'shipped', courier = $2, tracking_reference = $3,
           shipped_at = now(), updated_at = now()
    WHERE id = $1
    `,
    [orderId, courier, trackingReference],
  );
}

export async function markDelivered(db: PoolClient, orderId: number) {
  await db.query(
    `UPDATE orders SET fulfilment_status = 'delivered', delivered_at = now(), updated_at = now() WHERE id = $1`,
    [orderId],
  );
}

// Cancels a paid order and puts its stock back. Only stock that was actually taken for this
// order goes back: if an item was already short when it was paid for, there's nothing to return.
export async function cancelPaidOrder(db: PoolClient, orderId: number, adminUserId: number | null) {
  await db.query(
    `UPDATE orders SET fulfilment_status = 'cancelled', cancelled_at = now(), updated_at = now() WHERE id = $1`,
    [orderId],
  );

  const { rows: sold } = await db.query<{ variantId: number; quantity: number }>(
    `
    SELECT variant_id AS "variantId", (-SUM(quantity_change))::int AS quantity
    FROM inventory_movements
    WHERE order_id = $1 AND reason = 'sale'
    GROUP BY variant_id
    ORDER BY variant_id
    `,
    [orderId],
  );

  for (const item of sold) {
    await db.query(
      `UPDATE inventory SET quantity_on_hand = quantity_on_hand + $2, updated_at = now() WHERE variant_id = $1`,
      [item.variantId, item.quantity],
    );
    await db.query(
      `
      INSERT INTO inventory_movements (variant_id, quantity_change, reason, order_id, admin_user_id)
      VALUES ($1, $2, 'cancellation', $3, $4)
      `,
      [item.variantId, item.quantity, orderId, adminUserId],
    );
  }
}