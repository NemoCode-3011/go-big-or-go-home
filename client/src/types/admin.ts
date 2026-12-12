export type StaffRole = "owner" | "manager" | "support";

export type Permission =
  | "overview.view"
  | "orders.view"
  | "orders.write"
  | "products.view"
  | "products.write"
  | "inventory.write"
  | "promotions.write"
  | "campaigns.write"
  | "payments.view"
  | "payments.write"
  | "newsletter.view"
  | "reviews.moderate"
  | "team.manage"
  | "audit.view";

export type AdminMe = { role: StaffRole; permissions: Permission[] };

export type Overview = {
  today: { orders: number; revenueKobo: number | null }; // revenue is null for roles that can't see money
  days: { day: string; orders: number; revenueKobo: number | null }[];
  attention: { toShip: number; openPaymentIssues: number; lowStock: number };
  lowStock: {
    variantId: number;
    productName: string;
    variantName: string;
    sku: string;
    slug: string;
    stock: number;
    threshold: number;
  }[];
  latestOrders: {
    reference: string;
    customerName: string;
    totalKobo: number;
    paymentStatus: string;
    fulfilmentStatus: string;
    createdAt: string;
  }[];
  newsletter: { newThisWeek: number } | null;
};

export type StaffMember = {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: StaffRole;
  createdAt: string;
};
export type StaffInvite = {
  id: number;
  email: string;
  role: StaffRole;
  expiresAt: string;
  createdAt: string;
};

export type OrderTab =
  | "to_ship"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "all";

export type AdminOrderRow = {
  reference: string;
  customerName: string;
  email: string;
  createdAt: string;
  totalKobo: number;
  itemCount: number;
  paymentStatus: string;
  fulfilmentStatus: string;
};

export type AdminOrderList = {
  data: AdminOrderRow[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    counts: { toShip: number; shipped: number };
  };
};

export type AdminOrderDetail = {
  id: number;
  reference: string;
  createdAt: string;
  email: string;
  customerName: string;
  phone: string;
  deliveryAddress: {
    fullName: string;
    phone: string;
    line1: string;
    line2: string | null;
    city: string;
    state: string;
  };
  deliveryZone: string;
  currency: string;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  totalKobo: number;
  discountCode: string | null;
  paymentStatus: string;
  paymentReference: string | null;
  fulfilmentStatus: string;
  courier: string | null;
  trackingReference: string | null;
  paidAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  items: {
    productName: string;
    variantName: string;
    sku: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    imageUrl: string | null;
  }[];
  cancelledByCustomer: boolean;
};

export type OrderHistoryEntry = {
  action: string;
  details: Record<string, string> | null;
  createdAt: string;
  staffName: string | null;
};

export type ProductStatus = "draft" | "published" | "archived";

export type AdminProductRow = {
  id: number;
  name: string;
  slug: string;
  status: ProductStatus;
  source: string;
  editedInAdmin: boolean;
  updatedAt: string;
  categoryName: string;
  brandName: string | null;
  imageUrl: string | null;
  minPriceKobo: number | null;
  maxPriceKobo: number | null;
  variantCount: number;
  stock: number;
};

export type AdminVariant = {
  id: number;
  sku: string;
  name: string;
  priceKobo: number;
  compareAtPriceKobo: number | null;
  isDefault: boolean;
  isActive: boolean;
  stock: number;
  options: { optionTypeId: number; value: string }[];
};

export type AttributeType = "text" | "number" | "boolean";

export type AdminSpec = {
  attributeId: number;
  name: string;
  valueType: AttributeType;
  unit: string | null;
  multi: boolean;
  values: string[];
};

export type AdminProduct = {
  id: number;
  name: string;
  slug: string;
  description: string;
  status: ProductStatus;
  categoryId: number;
  subcategoryId: number | null;
  brandId: number | null;
  source: string;
  externalId: string | null;
  editedInAdmin: boolean;
  updatedAt: string;
  variants: AdminVariant[];
  specs: AdminSpec[];
};

export type ProductFormMeta = {
  categories: { id: number; name: string }[];
  subcategories: { id: number; categoryId: number; name: string }[];
  brands: { id: number; name: string }[];
  optionTypes: { id: number; name: string }[];
  categoryAttributes: {
    categoryId: number;
    id: number;
    name: string;
    valueType: AttributeType;
    unit: string | null;
    multi: boolean;
  }[];
};

export type ProductPayload = {
  name: string;
  slug: string;
  description: string;
  categoryId: number;
  subcategoryId: number | null;
  brandId: number | null;
  status: ProductStatus;
  specs: { attributeId: number; values: string[] }[];
  variants: {
    id?: number;
    sku: string;
    name: string;
    priceKobo: number;
    compareAtPriceKobo: number | null;
    isDefault: boolean;
    isActive: boolean;
    options: { optionTypeId: number; value: string }[];
  }[];
};
export type AdminImage = {
  id: number;
  url: string;
  altText: string;
  isPrimary: boolean;
};

export type StockFilter = "low" | "out" | "all";
export type AdjustReason = "restock" | "damaged" | "correction";

export type InventoryRow = {
  variantId: number;
  productId: number;
  productName: string;
  variantName: string;
  sku: string;
  productStatus: string;
  imageUrl: string | null;
  onHand: number;
  threshold: number;
  held: number;
};

export type StockMovement = {
  id: number;
  change: number;
  reason: "sale" | "restock" | "adjustment" | "cancellation" | "refund";
  note: string | null;
  createdAt: string;
  staffName: string | null;
  orderReference: string | null;
};
export type DiscountState = 'live' | 'scheduled' | 'ended' | 'used up' | 'off';

export type Discount = {
  id: number;
  code: string;
  type: 'percentage' | 'fixed';
  value: number;
  minSubtotalKobo: number;
  usageLimit: number | null;
  perCustomerLimit: number | null;
  usedCount: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  createdAt: string;
  state: DiscountState;
};

export type DiscountDetail = Discount & {
  redemptions: { reference: string; email: string; createdAt: string; discountKobo: number; totalKobo: number }[];
};

export type DiscountPayload = Omit<Discount, 'id' | 'usedCount' | 'createdAt' | 'state'>;

export type CampaignTheme = 'navy' | 'sky' | 'lavender';

export type AdminCampaign = {
  id: number;
  name: string;
  eyebrow: string;
  headline: string;
  highlight: string;
  subtext: string;
  ctaLabel: string;
  ctaUrl: string;
  announcement: string;
  theme: CampaignTheme;
  imageUrl: string | null;
  collectionId: number | null;
  discountId: number | null;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  state: 'live' | 'scheduled' | 'ended' | 'off';
};

export type CampaignPayload = Omit<AdminCampaign, 'id' | 'imageUrl' | 'state'>;

export type CampaignFormMeta = {
  collections: { id: number; name: string; isActive: boolean; productCount: number }[];
  discounts: { id: number; code: string; isActive: boolean }[];
};

export type AdminCollection = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  isSystem: boolean;
  productCount: number;
};

export type AdminCollectionDetail = Omit<AdminCollection, 'productCount'> & {
  products: { id: number; name: string; status: string; imageUrl: string | null }[];
};


export type SubscriberFilter = 'subscribed' | 'unsubscribed';
export type Subscriber = { id: number; email: string; subscribedAt: string; unsubscribedAt: string | null };

export type RefundStatus = 'pending' | 'processing' | 'processed' | 'failed' | 'needs-attention';

export type RefundRow = {
  reference: string;
  orderReference: string;
  customerName: string;
  amount: number;
  currency: string;
  status: RefundStatus;
  reason: string;
  lastError: string | null;
  requestedBy: string | null;
  createdAt: string;
  processedAt: string | null;
};

export type OrderRefunds = { paid: number; refunded: number; currency: string; refunds: RefundRow[] } | null;

export type PaymentIssue = {
  id: number;
  type: 'amount_mismatch' | 'currency_mismatch' | 'stock_unavailable' | 'paid_after_failure' | 'duplicate_charge' | 'discount_over_limit';
  details: Record<string, unknown>;
  status: 'open' | 'resolved';
  resolutionNote: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  createdAt: string;
  orderReference: string;
  customerName: string;
  currency: string;
  orderTotal: number;
  paidAmount: number | null;
  paidCurrency: string | null;
};

export type RefundNeeded = { orderReference: string; customerName: string; cancelledAt: string; currency: string; paid: number; refunded: number };

export type ProblemRow = {
  id: number;
  reason: string;
  status: 'open' | 'resolved';
  createdAt: string;
  updatedAt: string;
  orderReference: string;
  customerName: string;
  messageCount: number;
  needsReply: boolean;
};

export type ProblemDetail = {
  id: number;
  reason: string;
  status: 'open' | 'resolved';
  createdAt: string;
  resolvedAt: string | null;
  orderReference: string;
  customerName: string;
  email: string;
   messages: { id: number; author: 'customer' | 'staff'; body: string; createdAt: string; staffName: string | null; images: string[] }[];
};

export type ReturnTab = 'requested' | 'approved' | 'received' | 'closed';

export type ReturnRow = {
  id: number;
  reason: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  orderReference: string;
  customerName: string;
  itemCount: number;
};

export type ReturnDetail = {
  id: number;
  reason: string;
  details: string;
  images: string[];
  status: 'requested' | 'approved' | 'rejected' | 'received' | 'refunding' | 'refunded' | 'declined';
  staffNote: string | null;
  createdAt: string;
  orderReference: string;
  customerName: string;
  email: string;
  currency: string;
  deliveryFee: number;
  items: { orderItemId: number; productName: string; variantName: string; quantity: number; unitPrice: number; restocked: boolean }[];
};