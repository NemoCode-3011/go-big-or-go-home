export type OrderListItem = {
  reference: string;
  createdAt: string;
  currency: string;
  total: number;
  paymentStatus: string;
  fulfilmentStatus: string;
  itemCount: number;
  imageUrl: string | null;
  unreadReplies: number;
};

export type OrderDetail = {
  id: number;
  reference: string;
  createdAt: string;
  email: string;
  customerName: string;
  phone: string;
  deliveryAddress: { fullName: string; phone: string; line1: string; line2: string | null; city: string; state: string };
  deliveryZone: string;
  currency: string;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  discountCode: string | null;
  paymentStatus: string;
  fulfilmentStatus: string;
  trackingReference: string | null;
  paidAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  items: { productName: string; variantName: string; quantity: number; unitPrice: number; lineTotal: number; imageUrl: string | null; productSlug: string | null }[];
  payUrl: string | null;
};

export type ProblemReason = 'not_arrived' | 'missing_item' | 'damaged' | 'wrong_item' | 'payment' | 'refund' | 'other';

export type OrderProblem = {
  id: number;
  reason: ProblemReason;
  status: 'open' | 'resolved';
  createdAt: string;
  seenAt: string;
  messages: { id: number; author: 'customer' | 'staff'; body: string; createdAt: string; staffName: string | null; images: string[] }[];
};

export type ReturnReason = 'changed_mind' | 'damaged' | 'wrong_item' | 'not_as_described' | 'faulty';

export type OrderReturn = {
  id: number;
  reason: ReturnReason;
  details: string;
  images: string[];
  status: 'requested' | 'approved' | 'rejected' | 'received' | 'refunding' | 'refunded' | 'declined';
  staffNote: string | null;
  createdAt: string;
  items: { orderItemId: number; productName: string; variantName: string; quantity: number; unitPrice: number; restocked: boolean }[];
};

export type ReturnsInfo = {
  window: { open: boolean; message: string };
  items: { orderItemId: number; productName: string; variantName: string; imageUrl: string | null; unitPrice: number; quantity: number; returnable: number }[];
  returns: OrderReturn[];
};