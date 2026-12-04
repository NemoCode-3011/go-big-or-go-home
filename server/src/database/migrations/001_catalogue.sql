
CREATE TABLE categories (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name          TEXT NOT NULL,
  slug          TEXT NOT NULL UNIQUE,
  description   TEXT,
  display_order INT NOT NULL DEFAULT 0,
  is_active     BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE subcategories (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  category_id   BIGINT NOT NULL REFERENCES categories(id),
  name          TEXT NOT NULL,
  slug          TEXT NOT NULL,
  display_order INT NOT NULL DEFAULT 0,
  is_active     BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (category_id, slug),
  UNIQUE (id, category_id)
);

CREATE TABLE brands (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       TEXT NOT NULL,
  slug       TEXT NOT NULL UNIQUE,
  logo_url   TEXT,
  is_active  BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE products (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  category_id    BIGINT NOT NULL REFERENCES categories(id),
  subcategory_id BIGINT,
  brand_id       BIGINT REFERENCES brands(id),
  name           TEXT NOT NULL,
  slug           TEXT NOT NULL UNIQUE,
  description    TEXT NOT NULL DEFAULT '',
  status         TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (subcategory_id, category_id) REFERENCES subcategories(id, category_id)
);

CREATE TABLE product_variants (
  id                    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id            BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sku                   TEXT NOT NULL UNIQUE,
  name                  TEXT NOT NULL,
  price_kobo            BIGINT NOT NULL CHECK (price_kobo >= 0),
  compare_at_price_kobo BIGINT CHECK (compare_at_price_kobo >= 0),
  is_default            BOOLEAN NOT NULL DEFAULT false,
  is_active             BOOLEAN NOT NULL DEFAULT true,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX product_variants_one_default ON product_variants (product_id) WHERE is_default;

CREATE TABLE option_types (
  id   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE
);

CREATE TABLE variant_option_values (
  variant_id     BIGINT NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  option_type_id BIGINT NOT NULL REFERENCES option_types(id),
  value          TEXT NOT NULL,
  PRIMARY KEY (variant_id, option_type_id)
);

CREATE TABLE product_images (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id    BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant_id    BIGINT REFERENCES product_variants(id) ON DELETE CASCADE,
  image_url     TEXT NOT NULL,
  alt_text      TEXT NOT NULL DEFAULT '',
  is_primary    BOOLEAN NOT NULL DEFAULT false,
  display_order INT NOT NULL DEFAULT 0
);

CREATE TABLE inventory (
  id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  variant_id          BIGINT NOT NULL UNIQUE REFERENCES product_variants(id) ON DELETE CASCADE,
  quantity_on_hand    INT NOT NULL DEFAULT 0 CHECK (quantity_on_hand >= 0),
  low_stock_threshold INT NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE attributes (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name           TEXT NOT NULL,
  slug           TEXT NOT NULL UNIQUE,
  value_type     TEXT NOT NULL CHECK (value_type IN ('text', 'number', 'boolean')),
  unit           TEXT,
  is_filterable  BOOLEAN NOT NULL DEFAULT true,
  is_multi_value BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE category_attributes (
  category_id   BIGINT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  attribute_id  BIGINT NOT NULL REFERENCES attributes(id) ON DELETE CASCADE,
  display_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (category_id, attribute_id)
);

CREATE TABLE product_attribute_values (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id    BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  attribute_id  BIGINT NOT NULL REFERENCES attributes(id),
  text_value    TEXT,
  numeric_value NUMERIC,
  boolean_value BOOLEAN,
  -- Exactly one of the three value columns is filled
  CHECK (num_nonnulls(text_value, numeric_value, boolean_value) = 1)
);

CREATE TABLE collections (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        TEXT NOT NULL,
  slug        TEXT NOT NULL UNIQUE,
  description TEXT,
  is_active   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE collection_products (
  collection_id BIGINT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  product_id    BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  display_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (collection_id, product_id)
);

-- Indexes for the queries the store runs most
CREATE INDEX products_category_status ON products (category_id, status);
CREATE INDEX products_brand ON products (brand_id);
CREATE INDEX product_variants_product ON product_variants (product_id);
CREATE INDEX product_attribute_values_product ON product_attribute_values (product_id);
CREATE INDEX product_attribute_values_number ON product_attribute_values (attribute_id, numeric_value);
CREATE INDEX product_attribute_values_text ON product_attribute_values (attribute_id, text_value);