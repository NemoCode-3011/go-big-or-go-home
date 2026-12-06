-- pg_trgm: fuzzy matching for typos. unaccent: "Pokémon" and "Pokemon" match the same.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

ALTER TABLE products
  ADD COLUMN search_text   TEXT NOT NULL DEFAULT '',
  ADD COLUMN search_vector TSVECTOR NOT NULL DEFAULT ''::tsvector;

CREATE INDEX products_search_vector ON products USING GIN (search_vector);
CREATE INDEX products_search_text_trgm ON products USING GIN (search_text gin_trgm_ops);

-- Rebuilds the search document for some products (or all of them when no ids are given).
-- The name counts most (A), then brand and category (B), then specs (C).
-- Specs go in twice, plain and with their unit, so both "240" and "240hz" match.
CREATE OR REPLACE FUNCTION refresh_product_search(only_ids BIGINT[] DEFAULT NULL) RETURNS void AS $$
  UPDATE products p
  SET search_text = d.txt, search_vector = d.vec
  FROM (
    SELECT p2.id,
      lower(unaccent(concat_ws(' ', p2.name, b.name, c.name, s.name, sp.txt))) AS txt,
      setweight(to_tsvector('english', unaccent(p2.name)), 'A') ||
      setweight(to_tsvector('english', unaccent(concat_ws(' ', b.name, c.name, s.name))), 'B') ||
      setweight(to_tsvector('english', unaccent(coalesce(sp.txt, ''))), 'C') AS vec
    FROM products p2
    JOIN categories c ON c.id = p2.category_id
    LEFT JOIN subcategories s ON s.id = p2.subcategory_id
    LEFT JOIN brands b ON b.id = p2.brand_id
    LEFT JOIN LATERAL (
      SELECT string_agg(
               concat_ws(' ',
                 pav.text_value,
                 trim_scale(pav.numeric_value)::text,
                 trim_scale(pav.numeric_value)::text || lower(coalesce(a.unit, ''))
               ), ' ') AS txt
      FROM product_attribute_values pav
      JOIN attributes a ON a.id = pav.attribute_id
      WHERE pav.product_id = p2.id
    ) sp ON true
    WHERE only_ids IS NULL OR p2.id = ANY(only_ids)
  ) d
  WHERE d.id = p.id;
$$ LANGUAGE sql;

-- Fill it in for everything that already exists
SELECT refresh_product_search();