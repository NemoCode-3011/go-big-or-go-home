-- Specs the setup builder checks compatibility with.
-- Safe to run on any database: it only adds what is missing, then moves PSU wattage (below).
INSERT INTO attributes (name, slug, value_type, unit) VALUES
  ('Socket', 'socket', 'text', NULL),
  ('Memory type', 'memory_type', 'text', NULL),
  ('Wattage', 'psu_wattage_w', 'number', 'W'),
  ('Max graphics card length', 'max_gpu_length_mm', 'number', 'mm'),
  ('Max output resolution', 'output_resolution', 'text', NULL),
  ('Max output refresh rate', 'output_refresh_hz', 'number', 'Hz')
ON CONFLICT (slug) DO NOTHING;

-- Show the PC specs as filters on the PC category, and the output specs on consoles
INSERT INTO category_attributes (category_id, attribute_id, display_order)
SELECT c.id, a.id, 50 + row_number() OVER (PARTITION BY c.id ORDER BY a.id)
FROM categories c
JOIN attributes a ON (c.slug = 'gaming-pcs-components' AND a.slug IN ('socket', 'memory_type', 'psu_wattage_w', 'max_gpu_length_mm'))
                  OR (c.slug = 'consoles-handhelds' AND a.slug IN ('output_resolution', 'output_refresh_hz'))
ON CONFLICT DO NOTHING;

-- Power supplies stored their wattage as "Power draw" (tdp_w), the graphics-card field.
-- Move it to its own attribute, so a PSU's capacity can't be mistaken for what a part uses.
UPDATE product_attribute_values pav
SET attribute_id = (SELECT id FROM attributes WHERE slug = 'psu_wattage_w')
FROM products p
JOIN subcategories s ON s.id = p.subcategory_id
WHERE pav.product_id = p.id
  AND s.slug = 'power-supplies'
  AND pav.attribute_id = (SELECT id FROM attributes WHERE slug = 'tdp_w');
