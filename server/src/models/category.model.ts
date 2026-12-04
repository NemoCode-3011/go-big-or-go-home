import { pool } from '../database/db';

export type Subcategory = {
  id: number;
  name: string;
  slug: string;
};

export type Category = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  subcategories: Subcategory[];
};

// All active categories, each with its active subcategories nested inside.
export async function findActiveCategories(): Promise<Category[]> {
  const { rows } = await pool.query<Category>(`
    SELECT
      c.id, c.name, c.slug, c.description,
      COALESCE(
        json_agg(
          json_build_object('id', s.id, 'name', s.name, 'slug', s.slug)
          ORDER BY s.display_order
        ) FILTER (WHERE s.id IS NOT NULL),
        '[]'
      ) AS subcategories
    FROM categories c
    LEFT JOIN subcategories s ON s.category_id = c.id AND s.is_active
    WHERE c.is_active
    GROUP BY c.id
    ORDER BY c.display_order
  `);
  return rows;
}