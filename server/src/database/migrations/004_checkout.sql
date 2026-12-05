-- Exchange rates. ngn_per_unit = how many naira one unit is worth (1 for NGN).
CREATE TABLE currencies (
  code          TEXT PRIMARY KEY CHECK (code ~ '^[A-Z]{3}$'),
  name          TEXT NOT NULL,
  symbol        TEXT NOT NULL,
  ngn_per_unit  NUMERIC(12, 4) NOT NULL CHECK (ngn_per_unit > 0),
  can_charge    BOOLEAN NOT NULL DEFAULT false, -- can Paystack charge in it?
  is_active     BOOLEAN NOT NULL DEFAULT true,
  display_order INT NOT NULL DEFAULT 0,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE delivery_zones (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       TEXT NOT NULL,
  states     TEXT[] NOT NULL, -- a Postgres array: the states this zone covers
  fee_kobo   BIGINT NOT NULL CHECK (fee_kobo >= 0),
  min_days   INT NOT NULL CHECK (min_days >= 0),
  max_days   INT NOT NULL,
  is_active  BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (max_days >= min_days)
);
-- GIN index: makes "is this state in the array?" fast
CREATE INDEX delivery_zones_states ON delivery_zones USING GIN (states);

CREATE TABLE discounts (
  id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code               TEXT NOT NULL UNIQUE CHECK (code = upper(code)),
  type               TEXT NOT NULL CHECK (type IN ('percentage', 'fixed')),
  value              BIGINT NOT NULL CHECK (value > 0),
  min_subtotal_kobo  BIGINT NOT NULL DEFAULT 0,
  usage_limit        INT,
  per_customer_limit INT,
  used_count         INT NOT NULL DEFAULT 0,
  starts_at          TIMESTAMPTZ,
  ends_at            TIMESTAMPTZ,
  is_active          BOOLEAN NOT NULL DEFAULT true,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (type <> 'percentage' OR value <= 100)
);