-- Where each product came from, so re-running the import updates instead of duplicating.
ALTER TABLE products
  ADD COLUMN source TEXT NOT NULL DEFAULT 'seed'
    CHECK (source IN ('seed', 'manual', 'icecat', 'rawg')),
  ADD COLUMN external_id TEXT;

-- One row per (source, external_id). Partial: seed/manual products have no external id.
CREATE UNIQUE INDEX products_source_external_id_key
  ON products (source, external_id)
  WHERE external_id IS NOT NULL;