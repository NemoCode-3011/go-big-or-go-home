CREATE TABLE refunds (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id       BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  payment_id     BIGINT NOT NULL REFERENCES payments(id),
  reference      TEXT NOT NULL UNIQUE,            -- mine, sent to Paystack so the two always match
  amount         BIGINT NOT NULL CHECK (amount > 0), -- in the payment's currency, smallest unit
  currency       TEXT NOT NULL,
  status         TEXT NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending', 'processing', 'processed', 'failed', 'needs-attention')),
  reason         TEXT NOT NULL,
  last_error     TEXT,
  requested_by   BIGINT REFERENCES users(id) ON DELETE SET NULL,
  processed_at   TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX refunds_payment ON refunds (payment_id);
CREATE INDEX refunds_order ON refunds (order_id);