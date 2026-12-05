CREATE TABLE orders (
  id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reference          TEXT NOT NULL UNIQUE,                 -- e.g. GBGH-7K3Q9X
  idempotency_key    TEXT NOT NULL UNIQUE,                 -- stops duplicate orders
  user_id            BIGINT REFERENCES users(id) ON DELETE SET NULL, -- null for guests
  email              TEXT NOT NULL,
  customer_name      TEXT NOT NULL,
  phone              TEXT NOT NULL,
  delivery_address   JSONB NOT NULL,                       -- a snapshot, not a link to addresses
  delivery_zone      TEXT NOT NULL,
  currency           TEXT NOT NULL,                        -- what i charged in
  ngn_per_unit       NUMERIC(12, 4) NOT NULL,              -- the rate used
  subtotal           BIGINT NOT NULL,                      -- amounts in the charged currency…
  delivery_fee       BIGINT NOT NULL,
  discount           BIGINT NOT NULL DEFAULT 0,
  total              BIGINT NOT NULL,
  subtotal_kobo      BIGINT NOT NULL,                      -- …and their naira equivalents
  delivery_fee_kobo  BIGINT NOT NULL,
  discount_kobo      BIGINT NOT NULL DEFAULT 0,
  total_kobo         BIGINT NOT NULL,
  discount_code      TEXT,
  payment_status     TEXT NOT NULL DEFAULT 'pending'
                     CHECK (payment_status IN ('pending', 'successful', 'failed', 'abandoned', 'refunded')),
  fulfilment_status  TEXT NOT NULL DEFAULT 'pending'
                     CHECK (fulfilment_status IN ('pending', 'processing', 'shipped', 'delivered', 'cancelled')),
  tracking_reference TEXT,
  paid_at            TIMESTAMPTZ,
  shipped_at         TIMESTAMPTZ,
  delivered_at       TIMESTAMPTZ,
  cancelled_at       TIMESTAMPTZ,
  confirmation_email_sent_at TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX orders_user ON orders (user_id);
CREATE INDEX orders_email ON orders (email);
CREATE INDEX orders_created ON orders (created_at);
CREATE INDEX orders_paid ON orders (paid_at);

-- What was bought, copied at purchase time (later price or name changes don't touch old orders)
CREATE TABLE order_items (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id        BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id      BIGINT REFERENCES products(id) ON DELETE SET NULL,
  variant_id      BIGINT REFERENCES product_variants(id) ON DELETE SET NULL,
  product_name    TEXT NOT NULL,
  variant_name    TEXT NOT NULL,
  sku             TEXT NOT NULL,
  image_url       TEXT,
  unit_price      BIGINT NOT NULL,
  unit_price_kobo BIGINT NOT NULL,
  quantity        INT NOT NULL CHECK (quantity > 0),
  line_total      BIGINT NOT NULL
);
CREATE INDEX order_items_order ON order_items (order_id);

CREATE TABLE payments (
  id                      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id                BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  reference               TEXT NOT NULL UNIQUE,
  amount                  BIGINT NOT NULL,
  currency                TEXT NOT NULL,
  status                  TEXT NOT NULL DEFAULT 'pending'
                          CHECK (status IN ('pending', 'successful', 'failed', 'abandoned', 'refunded')),
  authorization_url       TEXT,
  provider_transaction_id TEXT,
  gateway_response        TEXT,
  verified_at             TIMESTAMPTZ,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX payments_order ON payments (order_id);
CREATE INDEX payments_status ON payments (status, created_at);

CREATE TABLE stock_reservations (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id   BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  variant_id BIGINT NOT NULL REFERENCES product_variants(id),
  quantity   INT NOT NULL CHECK (quantity > 0),
  status     TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'consumed', 'released')),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX stock_reservations_active ON stock_reservations (variant_id) WHERE status = 'active';

-- Every stock change, with a reason (APRD 6.7)
CREATE TABLE inventory_movements (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  variant_id      BIGINT NOT NULL REFERENCES product_variants(id),
  quantity_change INT NOT NULL,
  reason          TEXT NOT NULL CHECK (reason IN ('sale', 'restock', 'adjustment', 'cancellation', 'refund')),
  order_id        BIGINT REFERENCES orders(id) ON DELETE SET NULL,
  admin_user_id   BIGINT REFERENCES users(id) ON DELETE SET NULL,
  note            TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX inventory_movements_variant ON inventory_movements (variant_id, created_at);

CREATE TABLE discount_redemptions (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  discount_id BIGINT NOT NULL REFERENCES discounts(id),
  order_id    BIGINT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  email       TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);