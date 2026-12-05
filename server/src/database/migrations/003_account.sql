CREATE TABLE addresses (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  full_name  TEXT NOT NULL,
  phone      TEXT NOT NULL,
  line1      TEXT NOT NULL,
  line2      TEXT,
  city       TEXT NOT NULL,
  state      TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX addresses_user ON addresses (user_id);
-- Only one default address per user, enforced by the database
CREATE UNIQUE INDEX addresses_one_default ON addresses (user_id) WHERE is_default;

-- A signed-in user's saved bag
CREATE TABLE cart_items (
  user_id           BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  variant_id        BIGINT NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  quantity          INT NOT NULL CHECK (quantity BETWEEN 1 AND 10),
  price_kobo_at_add BIGINT NOT NULL CHECK (price_kobo_at_add >= 0),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, variant_id)
);