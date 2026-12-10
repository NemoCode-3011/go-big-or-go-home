import type { PoolClient } from "pg";
import { pool } from "../database/db";

export const RETURN_REASONS = [
  "changed_mind",
  "damaged",
  "wrong_item",
  "not_as_described",
  "faulty",
] as const;
export type ReturnReason = (typeof RETURN_REASONS)[number];
export const RETURN_DAYS = 7;

export class ReturnError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

// How many of each item can still go back: bought, minus anything in a return that wasn't rejected
const RETURNABLE = `
  SELECT i.id AS "orderItemId", i.product_name AS "productName", i.variant_name AS "variantName",
         i.image_url AS "imageUrl", i.unit_price AS "unitPrice", i.quantity, i.variant_id AS "variantId",
         i.quantity - COALESCE((
           SELECT SUM(ri.quantity) FROM return_items ri JOIN returns r ON r.id = ri.return_id
                     WHERE ri.order_item_id = i.id AND r.status NOT IN ('rejected', 'declined')
         ), 0)::int AS returnable
  FROM order_items i WHERE i.order_id = $1 ORDER BY i.id`;

export async function findReturnableItems(
  orderId: number,
  db: Pick<PoolClient, "query"> = pool,
) {
  const { rows } = await db.query<{
    orderItemId: number;
    productName: string;
    variantName: string;
    imageUrl: string | null;
    unitPrice: number;
    quantity: number;
    returnable: number;
  }>(RETURNABLE, [orderId]);
  return rows;
}

const RETURN_COLUMNS = `
  r.id, r.reason, r.details, r.image_urls AS images, r.status, r.staff_note AS "staffNote",
  r.created_at AS "createdAt", r.decided_at AS "decidedAt", r.received_at AS "receivedAt", r.refunded_at AS "refundedAt",
  (SELECT json_agg(json_build_object(
      'orderItemId', ri.order_item_id, 'productName', i.product_name, 'variantName', i.variant_name,
      'quantity', ri.quantity, 'unitPrice', i.unit_price, 'restocked', ri.restocked
    ) ORDER BY i.id)
   FROM return_items ri JOIN order_items i ON i.id = ri.order_item_id WHERE ri.return_id = r.id) AS items`;

export async function findReturnsForOrder(orderId: number) {
  const { rows } = await pool.query(
    `SELECT ${RETURN_COLUMNS} FROM returns r WHERE r.order_id = $1 ORDER BY r.created_at DESC`,
    [orderId],
  );
  return rows;
}

// The order is locked, so two requests at once can't both claim the same items
export async function createReturn(
  db: PoolClient,
  input: {
    orderId: number;
    reason: ReturnReason;
    details: string;
    images: string[];
    items: { orderItemId: number; quantity: number }[];
  },
) {
  await db.query(`SELECT 1 FROM orders WHERE id = $1 FOR UPDATE`, [
    input.orderId,
  ]);
  const available = new Map(
    (await findReturnableItems(input.orderId, db)).map((i) => [
      i.orderItemId,
      i,
    ]),
  );

  for (const item of input.items) {
    const line = available.get(item.orderItemId);
    if (!line)
      throw new ReturnError(
        400,
        "BAD_ITEM",
        "One of those items isn’t on this order.",
      );
    if (item.quantity > line.returnable) {
      throw new ReturnError(
        400,
        "TOO_MANY",
        `You can return at most ${line.returnable} × ${line.productName}.`,
      );
    }
  }

  const { rows } = await db.query<{ id: number }>(
    `INSERT INTO returns (order_id, reason, details, image_urls) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING RETURNING id`,
    [input.orderId, input.reason, input.details, input.images],
  );
  if (!rows[0])
    throw new ReturnError(
      409,
      "ALREADY_OPEN",
      "You already have a return in progress for this order.",
    );

  for (const item of input.items) {
    await db.query(
      `INSERT INTO return_items (return_id, order_item_id, quantity) VALUES ($1, $2, $3)`,
      [rows[0].id, item.orderItemId, item.quantity],
    );
  }
  return rows[0].id;
}

// ---------- Admin ----------

export const RETURN_TABS = [
  "requested",
  "approved",
  "received",
  "closed",
] as const;
export type ReturnTab = (typeof RETURN_TABS)[number];

export async function findReturns(tab: ReturnTab) {
  const where = tab === 'closed'
    ? `r.status IN ('rejected', 'refunded', 'declined')`
    : tab === 'received'
      ? `r.status IN ('received', 'refunding')`
      : `r.status = $1`;
  const { rows } = await pool.query(
    `
    SELECT r.id, r.reason, r.status, r.created_at AS "createdAt", r.updated_at AS "updatedAt",
           o.reference AS "orderReference", o.customer_name AS "customerName",
           (SELECT COALESCE(SUM(quantity), 0)::int FROM return_items WHERE return_id = r.id) AS "itemCount"
    FROM returns r JOIN orders o ON o.id = r.order_id
    WHERE ${where}
    ORDER BY r.updated_at ${tab === "closed" ? "DESC" : "ASC"}
    LIMIT 200
    `,
    tab === "closed" || tab === "received" ? [] : [tab],
  );
  return rows;
}

export async function findReturn(id: number) {
  const { rows } = await pool.query(
    `
    SELECT ${RETURN_COLUMNS},
           o.reference AS "orderReference", o.customer_name AS "customerName", o.email,
           o.currency, o.delivery_fee AS "deliveryFee", o.delivered_at AS "deliveredAt"
    FROM returns r JOIN orders o ON o.id = r.order_id
    WHERE r.id = $1
    `,
    [id],
  );
  return rows[0] ?? null;
}

export async function lockReturn(db: PoolClient, id: number) {
  const { rows } = await db.query<{
    id: number;
    status: string;
    orderId: number;
  }>(
    `SELECT id, status, order_id AS "orderId" FROM returns WHERE id = $1 FOR UPDATE`,
    [id],
  );
  return rows[0] ?? null;
}

export async function updateReturn(
  db: PoolClient,
  id: number,
  changes: {
    status: string;
    staffNote?: string | null;
    decidedBy?: number;
    stamp?: "decided_at" | "received_at" | "refunded_at" | null;
  },
) {
  await db.query(
    `
    UPDATE returns SET status = $2, staff_note = COALESCE($3, staff_note), decided_by = COALESCE($4, decided_by),
           ${changes.stamp ? `${changes.stamp} = now(),` : ""} updated_at = now()
    WHERE id = $1
    `,
    [id, changes.status, changes.staffNote ?? null, changes.decidedBy ?? null],
  );
}

// Puts the chosen items back on the shelf, with a stock record for each
export async function restockReturnItems(
  db: PoolClient,
  returnId: number,
  orderItemIds: number[],
  adminUserId: number,
) {
  const { rows } = await db.query<{
    orderItemId: number;
    variantId: number | null;
    quantity: number;
  }>(
    `
    SELECT ri.order_item_id AS "orderItemId", i.variant_id AS "variantId", ri.quantity
    FROM return_items ri JOIN order_items i ON i.id = ri.order_item_id
    WHERE ri.return_id = $1 AND ri.order_item_id = ANY($2) AND NOT ri.restocked
    ORDER BY i.variant_id
    FOR UPDATE OF ri
    `,
    [returnId, orderItemIds],
  );

  for (const item of rows) {
    if (!item.variantId) continue; // the product was deleted since: nothing to put back
    await db.query(
      `UPDATE inventory SET quantity_on_hand = quantity_on_hand + $2, updated_at = now() WHERE variant_id = $1`,
      [item.variantId, item.quantity],
    );
    await db.query(
      `INSERT INTO inventory_movements (variant_id, quantity_change, reason, admin_user_id, note) VALUES ($1, $2, 'refund', $3, $4)`,
      [item.variantId, item.quantity, adminUserId, `Return #${returnId}`],
    );
    await db.query(
      `UPDATE return_items SET restocked = true WHERE return_id = $1 AND order_item_id = $2`,
      [returnId, item.orderItemId],
    );
  }
}
