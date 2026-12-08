export type Availability = "in_stock" | "low_stock" | "out_of_stock";

export type Category = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  subcategories: { id: number; name: string; slug: string }[];
};

export type ProductSummary = {
  id: number;
  name: string;
  slug: string;
  brand: string | null;
  minPriceKobo: number;
  maxPriceKobo: number;
  compareAtPriceKobo: number | null;
  imageUrl: string | null;
  imageAlt: string | null;
  availability: Availability;
  platforms: string[];
};

export type BrandFacet = { name: string; slug: string; count: number };

export type ProductListResponse = {
  data: ProductSummary[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    brands: BrandFacet[];
    specs: SpecFacet[];
  };
};

export type Variant = {
  id: number;
  sku: string;
  name: string;
  priceKobo: number;
  compareAtPriceKobo: number | null;
  isDefault: boolean;
  availability: Availability;
  options: Record<string, string>;
};

export type ProductDetail = {
  id: number;
  name: string;
  slug: string;
  description: string;
  brand: string | null;
  category: { name: string; slug: string };
  subcategory: { name: string; slug: string } | null;
  variants: Variant[];
  images: { id: number; variantId: number | null; url: string; alt: string }[];
  specs: { name: string; unit: string | null; value: string }[];
  platformVersions: { label: string; slug: string }[];
};

export type HomeCategory = {
  name: string;
  slug: string;
  imageUrl: string | null;
};

export type PlatformTab = "all" | "playstation" | "xbox" | "nintendo" | "pc";

export type HomeData = {
  categories: HomeCategory[];
  trending: Record<PlatformTab, ProductSummary[]>;
  deals: ProductSummary[];
  newArrivals: ProductSummary[];
  campaign: LiveCampaign | null;
  campaignProducts: ProductSummary[];
};

export type SpecFacet = {
  slug: string;
  name: string;
  unit: string | null;
  type: "text" | "number" | "boolean";
  values: { value: string; count: number }[];
};

export type LiveCampaign = {
  id: number;
  eyebrow: string;
  headline: string;
  highlight: string;
  subtext: string;
  ctaLabel: string;
  ctaUrl: string;
  announcement: string;
  theme: "navy" | "sky" | "lavender";
  imageUrl: string | null;
  endsAt: string;
  collectionSlug: string | null;
  discountCode: string | null;
  discountType: "percentage" | "fixed" | null;
  discountValue: number | null;
};
