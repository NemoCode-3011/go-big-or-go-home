-- Every webhook Paystack sends, stored once (retries are ignored by the UNIQUE key)
CREATE TABLE webhook_events (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  provider     TEXT NOT NULL DEFAULT 'paystack',
  event_type   TEXT NOT NULL,
  provider_key TEXT NOT NULL UNIQUE,
  payload      JSONB NOT NULL,
  received_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ,
  error        TEXT
);

-- Payment problems for the admin to sort out.
CREATE TABLE payment_discrepancies (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id        BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  payment_id      BIGINT REFERENCES payments(id) ON DELETE SET NULL,
  type            TEXT NOT NULL CHECK (type IN ('amount_mismatch', 'currency_mismatch', 'stock_unavailable', 'paid_after_failure', 'duplicate_charge')),
  details         JSONB NOT NULL DEFAULT '{}',
  status          TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  resolution_note TEXT,
  resolved_by     BIGINT REFERENCES users(id) ON DELETE SET NULL,
  resolved_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (payment_id, type) -- the same problem is recorded once
);
CREATE INDEX payment_discrepancies_open ON payment_discrepancies (created_at) WHERE status = 'open';