-- So the admin timeline can say who cancelled
ALTER TABLE orders ADD COLUMN cancelled_by_customer BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE order_problems (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id    BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  reason      TEXT NOT NULL CHECK (reason IN ('not_arrived', 'missing_item', 'damaged', 'wrong_item', 'payment', 'refund', 'other')),
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  resolved_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
  resolved_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- One open conversation per order: extra messages go into it, not a new one
CREATE UNIQUE INDEX order_problems_one_open ON order_problems (order_id) WHERE status = 'open';

CREATE TABLE order_problem_messages (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  problem_id    BIGINT NOT NULL REFERENCES order_problems(id) ON DELETE CASCADE,
  author        TEXT NOT NULL CHECK (author IN ('customer', 'staff')),
  staff_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  body          TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX order_problem_messages_problem ON order_problem_messages (problem_id, created_at);