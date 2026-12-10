CREATE TABLE returns (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id    BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  reason      TEXT NOT NULL CHECK (reason IN ('changed_mind', 'damaged', 'wrong_item', 'not_as_described', 'faulty')),
  details     TEXT NOT NULL,
  image_urls  TEXT[] NOT NULL DEFAULT '{}',
  status      TEXT NOT NULL DEFAULT 'requested'
              CHECK (status IN ('requested', 'approved', 'rejected', 'received', 'refunded')),
  staff_note  TEXT,                          -- shown to the customer: instructions or why it was rejected
  decided_by  BIGINT REFERENCES users(id) ON DELETE SET NULL,
  decided_at  TIMESTAMPTZ,
  received_at TIMESTAMPTZ,
  refunded_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- One return in progress per order at a time
CREATE UNIQUE INDEX returns_one_open ON returns (order_id) WHERE status IN ('requested', 'approved', 'received');

CREATE TABLE return_items (
  return_id     BIGINT NOT NULL REFERENCES returns(id) ON DELETE CASCADE,
  order_item_id BIGINT NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
  quantity      INT NOT NULL CHECK (quantity > 0),
  restocked     BOOLEAN NOT NULL DEFAULT false,
  PRIMARY KEY (return_id, order_item_id)
);