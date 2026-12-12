import type { PoolClient } from "pg";
import { pool, withTransaction } from "../database/db";
import { recordDiscrepancy } from "./discrepancy.model";

export type OrderAddress = {
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
};

export async function findOrderByIdempotencyKey(key: string) {
  const { rows } = await pool.query<{
    reference: string;
    paymentStatus: string;
    authorizationUrl: string | null;
  }>(
    `
    SELECT o.reference, o.payment_status AS "paymentStatus", p.authorization_url AS "authorizationUrl"
    FROM orders o LEFT JOIN payments p ON p.order_id = o.id
    WHERE o.idempotency_key = $1
    `,
    [key],
  );
  return rows[0] ?? null;
}

// Locks the stock rows and returns what's actually available for each variant.
// FOR UPDATE: other checkouts must wait until I commit, so two people can't take the last unit.
// ORDER BY variant_id: everyone locks rows in the same order, which prevents deadlocks.
export async function lockAvailableStock(
  client: PoolClient,
  variantIds: number[],
) {
  const { rows: stock } = await client.query<{
    variantId: number;
    onHand: number;
  }>(
    `
    SELECT variant_id AS "variantId", quantity_on_hand AS "onHand"
    FROM inventory WHERE variant_id = ANY($1)
    ORDER BY variant_id
    FOR UPDATE
    `,
    [variantIds],
  );
  const { rows: held } = await client.query<{
    variantId: number;
    reserved: number;
  }>(
    `
    SELECT variant_id AS "variantId", SUM(quantity)::int AS reserved
    FROM stock_reservations
    WHERE variant_id = ANY($1) AND status = 'active' AND expires_at > now()
    GROUP BY variant_id
    `,
    [variantIds],
  );
  const reserved = new Map(held.map((h) => [h.variantId, h.reserved]));
  return new Map(
    stock.map((s) => [
      s.variantId,
      s.onHand - (reserved.get(s.variantId) ?? 0),
    ]),
  );
}

export type NewOrder = {
  reference: string;
  idempotencyKey: string;
  userId: number | null;
  email: string;
  address: OrderAddress;
  deliveryZone: string;
  currency: string;
  ngnPerUnit: number;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  subtotalKobo: number;
  deliveryFeeKobo: number;
  discountKobo: number;
  totalKobo: number;
  discountCode: string | null;
};

export async function insertOrder(
  client: PoolClient,
  o: NewOrder,
): Promise<number> {
  const { rows } = await client.query<{ id: number }>(
    `
    INSERT INTO orders (
      reference, idempotency_key, user_id, email, customer_name, phone, delivery_address, delivery_zone,
      currency, ngn_per_unit, subtotal, delivery_fee, discount, total,
      subtotal_kobo, delivery_fee_kobo, discount_kobo, total_kobo, discount_code
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)
    RETURNING id
    `,
    [
      o.reference,
      o.idempotencyKey,
      o.userId,
      o.email,
      o.address.fullName,
      o.address.phone,
      JSON.stringify(o.address),
      o.deliveryZone,
      o.currency,
      o.ngnPerUnit,
      o.subtotal,
      o.deliveryFee,
      o.discount,
      o.total,
      o.subtotalKobo,
      o.deliveryFeeKobo,
      o.discountKobo,
      o.totalKobo,
      o.discountCode,
    ],
  );
  return rows[0].id;
}

export async function insertOrderItem(
  client: PoolClient,
  orderId: number,
  item: {
    productId: number;
    variantId: number;
    productName: string;
    variantName: string;
    sku: string;
    imageUrl: string | null;
    unitPrice: number;
    unitPriceKobo: number;
    quantity: number;
    lineTotal: number;
  },
) {
  await client.query(
    `
    INSERT INTO order_items (order_id, product_id, variant_id, product_name, variant_name, sku, image_url,
                             unit_price, unit_price_kobo, quantity, line_total)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    `,
    [
      orderId,
      item.productId,
      item.variantId,
      item.productName,
      item.variantName,
      item.sku,
      item.imageUrl,
      item.unitPrice,
      item.unitPriceKobo,
      item.quantity,
      item.lineTotal,
    ],
  );
}

export async function insertReservation(
  client: PoolClient,
  orderId: number,
  variantId: number,
  quantity: number,
) {
  await client.query(
    `
    INSERT INTO stock_reservations (order_id, variant_id, quantity, expires_at)
    VALUES ($1, $2, $3, now() + interval '30 minutes')
    `,
    [orderId, variantId, quantity],
  );
}

export async function insertPayment(
  client: PoolClient,
  orderId: number,
  reference: string,
  amount: number,
  currency: string,
) {
  await client.query(
    `INSERT INTO payments (order_id, reference, amount, currency) VALUES ($1, $2, $3, $4)`,
    [orderId, reference, amount, currency],
  );
}

export async function setAuthorizationUrl(reference: string, url: string) {
  await pool.query(
    `UPDATE payments SET authorization_url = $2, updated_at = now() WHERE reference = $1`,
    [reference, url],
  );
}

// Confirming or failing a payment

export type PaymentRecord = {
  id: number;
  orderId: number;
  status: string;
  amount: number;
  currency: string;
};

export async function findPaymentByReference(
  reference: string,
): Promise<PaymentRecord | null> {
  const { rows } = await pool.query<PaymentRecord>(
    `SELECT id, order_id AS "orderId", status, amount, currency FROM payments WHERE reference = $1`,
    [reference],
  );
  return rows[0] ?? null;
}

// Failed: record it and give the held stock back. Only acts on pending payments.
export async function failPayment(
  reference: string,
  status: "failed" | "abandoned",
  gatewayResponse: string,
) {
  await withTransaction(async (client) => {
    const { rows } = await client.query<{ orderId: number }>(
      `
      UPDATE payments SET status = $2, gateway_response = $3, verified_at = now(), updated_at = now()
      WHERE reference = $1 AND status = 'pending'
      RETURNING order_id AS "orderId"
      `,
      [reference, status, gatewayResponse],
    );
    if (!rows[0]) return; // already handled
    const orderId = rows[0].orderId;
    await client.query(
      `UPDATE orders SET payment_status = $2, updated_at = now() WHERE id = $1`,
      [orderId, status],
    );
    await client.query(
      `UPDATE stock_reservations SET status = 'released' WHERE order_id = $1 AND status = 'active'`,
      [orderId],
    );
  });
}

// Marks an order paid and deducts stock, exactly once.
// Returns true only for the call that actually did it (so only one confirmation email goes out).
export async function completePayment(
  paymentId: number,
  providerTransactionId: string,
  gatewayResponse: string,
) {
  return withTransaction(async (client) => {
    // Lock the payment row: a second verify running at the same time waits here,
    // then sees status = 'successful' and stops.
    const { rows: locked } = await client.query<{
      status: string;
      orderId: number;
    }>(
      `SELECT status, order_id AS "orderId" FROM payments WHERE id = $1 FOR UPDATE`,
      [paymentId],
    );
    if (!locked[0] || locked[0].status !== "pending") return false;
    const orderId = locked[0].orderId;

    await client.query(
      `
      UPDATE payments SET status = 'successful', provider_transaction_id = $2, gateway_response = $3,
             verified_at = now(), updated_at = now()
      WHERE id = $1
      `,
      [paymentId, providerTransactionId, gatewayResponse],
    );

    const { rows: orders } = await client.query<{
      email: string;
      discountCode: string | null;
    }>(
      `
      UPDATE orders SET payment_status = 'successful', fulfilment_status = 'processing', paid_at = now(), updated_at = now()
      WHERE id = $1
      RETURNING email, discount_code AS "discountCode"
      `,
      [orderId],
    );

    // Deduct stock for each item and record why
    const { rows: items } = await client.query<{
      variantId: number;
      quantity: number;
    }>(
      `SELECT variant_id AS "variantId", quantity FROM order_items WHERE order_id = $1 AND variant_id IS NOT NULL`,
      [orderId],
    );
    const missing: { variantId: number; quantity: number }[] = [];
    for (const item of items) {
      const { rowCount } = await client.query(
        `
        UPDATE inventory SET quantity_on_hand = quantity_on_hand - $2, updated_at = now()
        WHERE variant_id = $1 AND quantity_on_hand >= $2
        `,
        [item.variantId, item.quantity],
      );
      if (rowCount === 1) {
        await client.query(
          `INSERT INTO inventory_movements (variant_id, quantity_change, reason, order_id) VALUES ($1, $2, 'sale', $3)`,
          [item.variantId, -item.quantity, orderId],
        );
      } else {
        missing.push(item); // paid, but the stock is gone
      }
    }
    if (missing.length > 0) {
      await recordDiscrepancy(client, {
        orderId,
        paymentId,
        type: "stock_unavailable",
        details: { items: missing },
      });
    }

    await client.query(
      `UPDATE stock_reservations SET status = 'consumed' WHERE order_id = $1 AND status = 'active'`,
      [orderId],
    );

    // Count the discount use now that payment succeeded (APRD 6.9)
    const code = orders[0]?.discountCode;
    if (code) {
      const { rows: discounts } = await client.query<{
        id: number;
        usageLimit: number | null;
        usedCount: number;
        perCustomerLimit: number | null;
      }>(
        `
        SELECT id, usage_limit AS "usageLimit", used_count AS "usedCount",
               per_customer_limit AS "perCustomerLimit"
        FROM discounts WHERE code = $1
        FOR UPDATE
        `,
        [code],
      );
      if (discounts[0]) {
        const discount = discounts[0];
        const { rows: counts } = await client.query<{ usedByThem: number }>(
          `
          SELECT COUNT(*)::int AS "usedByThem"
          FROM discount_redemptions r
          WHERE r.discount_id = $1 AND lower(r.email) = lower($2)
          `,
          [discount.id, orders[0].email],
        );
        const usedByThem = counts[0]?.usedByThem ?? 0;
        const overGlobal = discount.usageLimit !== null && discount.usedCount >= discount.usageLimit;
        const overCustomer = discount.perCustomerLimit !== null && usedByThem >= discount.perCustomerLimit;

        if (!overGlobal && !overCustomer) {
          await client.query(
            `UPDATE discounts SET used_count = used_count + 1, updated_at = now() WHERE id = $1`,
            [discount.id],
          );
          await client.query(
            `INSERT INTO discount_redemptions (discount_id, order_id, email) VALUES ($1, $2, $3) ON CONFLICT (order_id) DO NOTHING`,
            [discount.id, orderId, orders[0].email],
          );
        } else {
          await recordDiscrepancy(client, {
            orderId,
            paymentId,
            type: "discount_over_limit",
            details: {
              code,
              usageLimit: discount.usageLimit,
              usedCount: discount.usedCount,
              perCustomerLimit: discount.perCustomerLimit,
              usedByThem,
            },
          });
        }
      }
    }
    return true;
  });
}

// Reading an order

export type OrderSummary = {
  id: number;
  reference: string;
  email: string;
  customerName: string;
  currency: string;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  deliveryZone: string;
  paymentStatus: string;
  items: {
    productName: string;
    variantName: string;
    quantity: number;
    lineTotal: number;
    imageUrl: string | null;
  }[];
};

export async function getOrderSummary(
  reference: string,
): Promise<OrderSummary | null> {
  const { rows } = await pool.query<OrderSummary>(
    `
    SELECT o.id, o.reference, o.email, o.customer_name AS "customerName", o.currency,
           o.subtotal, o.delivery_fee AS "deliveryFee", o.discount, o.total,
           o.delivery_zone AS "deliveryZone", o.payment_status AS "paymentStatus",
           COALESCE(json_agg(json_build_object(
             'productName', i.product_name, 'variantName', i.variant_name,
             'quantity', i.quantity, 'lineTotal', i.line_total, 'imageUrl', i.image_url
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

export async function markConfirmationSent(orderId: number) {
  await pool.query(
    `UPDATE orders SET confirmation_email_sent_at = now() WHERE id = $1`,
    [orderId],
  );
}

// ---------- Order history ----------

export type OrderListItem = {
  reference: string;
  createdAt: Date;
  currency: string;
  total: number;
  paymentStatus: string;
  fulfilmentStatus: string;
  itemCount: number;
  imageUrl: string | null;
  unreadReplies: number;
};

// The user's own orders, plus guest orders with their email once it's verified
export async function listOrdersForUser(
  userId: number,
  email: string,
  emailVerified: boolean,
): Promise<OrderListItem[]> {
  const { rows } = await pool.query<OrderListItem>(
    `
    SELECT o.reference, o.created_at AS "createdAt", o.currency, o.total,
           o.payment_status AS "paymentStatus", o.fulfilment_status AS "fulfilmentStatus",
           (SELECT COALESCE(SUM(quantity), 0)::int FROM order_items WHERE order_id = o.id) AS "itemCount",
           (SELECT image_url FROM order_items WHERE order_id = o.id ORDER BY id LIMIT 1) AS "imageUrl",
           -- Staff replies they haven't read yet, for the "New reply" badge
           (SELECT COUNT(*)::int
              FROM order_problem_messages m
              JOIN order_problems pr ON pr.id = m.problem_id
             WHERE pr.order_id = o.id AND m.author = 'staff' AND m.created_at > pr.customer_seen_at) AS "unreadReplies"
    FROM orders o
    WHERE (o.user_id = $1 OR ($3 AND o.email = $2))
      AND o.payment_status NOT IN ('failed', 'abandoned') -- hide attempts that never completed
    ORDER BY o.created_at DESC
    LIMIT 50
    `,
    [userId, email, emailVerified],
  );
  return rows;
}

export type OrderDetail = {
  id: number;
  userId: number | null;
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
  discountCode: string | null;
  paymentStatus: string;
  fulfilmentStatus: string;
  trackingReference: string | null;
  paidAt: Date | null;
  shippedAt: Date | null;
  deliveredAt: Date | null;
  cancelledAt: Date | null;
  items: {
    id: number;
    productName: string;
    variantName: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    imageUrl: string | null;
  }[];
  payUrl: string | null;
};

export async function getOrderDetail(
  reference: string,
): Promise<OrderDetail | null> {
  const { rows } = await pool.query<OrderDetail>(
    `
    SELECT o.id, o.user_id AS "userId", o.reference, o.created_at AS "createdAt",
           o.email, o.customer_name AS "customerName", o.phone,
           o.delivery_address AS "deliveryAddress", o.delivery_zone AS "deliveryZone",
           o.currency, o.subtotal, o.delivery_fee AS "deliveryFee", o.discount, o.total,
           o.discount_code AS "discountCode",
           o.payment_status AS "paymentStatus", o.fulfilment_status AS "fulfilmentStatus",
           o.tracking_reference AS "trackingReference",
           o.paid_at AS "paidAt", o.shipped_at AS "shippedAt",
           o.delivered_at AS "deliveredAt", o.cancelled_at AS "cancelledAt",           
           (SELECT p.authorization_url FROM payments p
             WHERE p.order_id = o.id AND p.status = 'pending'
               AND p.created_at > now() - interval '25 minutes'
             ORDER BY p.created_at DESC LIMIT 1) AS "payUrl",
           COALESCE(json_agg(json_build_object(
             'id', i.id,
             'productName', i.product_name, 'variantName', i.variant_name, 'quantity', i.quantity,
             'unitPrice', i.unit_price, 'lineTotal', i.line_total, 'imageUrl', i.image_url,
             -- For the "Review this item" link; null once the product is no longer on sale
             'productSlug', (SELECT slug FROM products WHERE id = i.product_id AND status = 'published')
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
