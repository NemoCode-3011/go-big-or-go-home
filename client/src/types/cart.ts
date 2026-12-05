export type LineStatus = 'ok' | 'reduced' | 'out_of_stock' | 'unavailable';

export type QuoteLine = {
  variantId: number;
  productName: string | null;
  productSlug: string | null;
  variantName: string | null;
  imageUrl: string | null;
  priceKobo: number;
  unitPrice: number;
  compareAtPrice: number | null;
  requestedQuantity: number;
  quantity: number;
  maxQuantity: number;
  lineTotal: number;
  status: LineStatus;
};

export type Quote = {
  currency: string;
  ngnPerUnit: number;
  chargeable: boolean;
  lines: QuoteLine[];
  itemCount: number;
  subtotal: number;
  deliveryFee: number | null;
  discount: number;
  total: number;
  subtotalKobo: number;
  deliveryFeeKobo: number | null;
  discountKobo: number;
  totalKobo: number;
  delivery: { zone: string; minDays: number; maxDays: number } | null;
  deliveryError: string | null;
  appliedDiscount: { code: string; type: 'percentage' | 'fixed'; value: number } | null;
  discountError: string | null;
  canCheckout: boolean;
};