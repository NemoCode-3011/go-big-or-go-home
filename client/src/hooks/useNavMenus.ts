import { useCategories } from './useCategories';

export type NavItem = { label: string; to: string };

// What each nav link's menu shows. "/shop" lists every category; a "/c/<slug>" link lists
// that category's subcategories. Anything else has no menu and stays a plain link.
export function useNavMenus() {
  const { data: categories } = useCategories();

  return function menuFor(to: string): NavItem[] {
    if (!categories) return [];
    if (to === '/shop') return categories.map((c) => ({ label: c.name, to: `/c/${c.slug}` }));

    const slug = to.match(/^\/c\/([^/?]+)/)?.[1];
    const category = categories.find((c) => c.slug === slug);
    if (!category) return [];

    return [
      { label: `All ${category.name}`, to: `/c/${category.slug}` },
      ...category.subcategories.map((s) => ({ label: s.name, to: `/c/${category.slug}?sub=${s.slug}` })),
    ];
  };
}