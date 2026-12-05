export type OrderListItem = {
  reference: string;
  createdAt: string;
  currency: string;
  total: number;
  paymentStatus: string;
  fulfilmentStatus: string;
  itemCount: number;
  imageUrl: string | null;
};

export type OrderDetail = {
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
  items: { productName: string; variantName: string; quantity: number; unitPrice: number; lineTotal: number; imageUrl: string | null }[];
};