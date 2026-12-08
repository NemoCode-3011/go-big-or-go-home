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
};

export type OrderHistoryEntry = {
  action: string;
  details: Record<string, string> | null;
  createdAt: string;
  staffName: string | null;
};
