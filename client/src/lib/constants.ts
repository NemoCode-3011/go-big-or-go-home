// A type describes the shape of data. Every nav item must have a label and a path.
export type NavItem = {
  label: string;
  to: string;
};

// Accessories, controllers and peripherals live under Shop, which lists every category
export const NAV_LINKS: NavItem[] = [
  { label: 'Shop', to: '/shop' },
  { label: 'Consoles', to: '/c/consoles-handhelds' },
  { label: 'PC Gaming', to: '/c/gaming-pcs-components' },
  { label: 'Games', to: '/c/video-games' },
];

// The seven top-level categories from the APRD (section 4.1).
// Assumption: slugs are finalised when the catalogue is seeded.
export const CATEGORY_LINKS: NavItem[] = [
  { label: 'Consoles & Handhelds', to: '/c/consoles-handhelds' },
  { label: 'Video Games', to: '/c/video-games' },
  { label: 'Controllers', to: '/c/controllers' },
  { label: 'Gaming PCs & Components', to: '/c/gaming-pcs-components' },
  { label: 'Gaming Peripherals', to: '/c/gaming-peripherals' },
  { label: 'Gaming Accessories', to: '/c/gaming-accessories' },
  { label: 'Culture & Collectibles', to: '/c/gaming-culture-collectibles' },
];

export const TRILOT_URL = 'https://trilottechnologies.vercel.app';
export const AUTHOR_NAME = 'Adeniyi Temilade';
export const AUTHOR_URL = 'https://adeniyitemilade-nine.vercel.app/';