CREATE TABLE campaigns (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name          TEXT NOT NULL,                         -- for staff only, e.g. "Black Friday 2026"
  eyebrow       TEXT NOT NULL DEFAULT '',              -- small line above the headline
  headline      TEXT NOT NULL,
  highlight     TEXT NOT NULL DEFAULT '',              -- part of the headline shown in the gradient
  subtext       TEXT NOT NULL DEFAULT '',
  cta_label     TEXT NOT NULL DEFAULT 'Shop now',
  cta_url       TEXT NOT NULL DEFAULT '/shop',
  announcement  TEXT NOT NULL DEFAULT '',              -- top bar message; empty = no bar
  theme         TEXT NOT NULL DEFAULT 'navy' CHECK (theme IN ('navy', 'sky', 'lavender')),
  image_url     TEXT,
  collection_id BIGINT REFERENCES collections(id) ON DELETE SET NULL,
  discount_id   BIGINT REFERENCES discounts(id) ON DELETE SET NULL,
  starts_at     TIMESTAMPTZ NOT NULL,
  ends_at       TIMESTAMPTZ NOT NULL,
  is_active     BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at),
  -- Two switched-on campaigns can never overlap in time: the database refuses it
  CONSTRAINT campaigns_no_overlap EXCLUDE USING gist (tstzrange(starts_at, ends_at) WITH &&) WHERE (is_active)
);