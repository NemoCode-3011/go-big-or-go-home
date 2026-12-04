export type LineStatus = 'ok' | 'reduced' | 'out_of_stock' | 'unavailable';

export type QuoteLine = {
  variantId: number;
  productName: string | null;
  productSlug: string | null;
  variantName: string | null;
  imageUrl: string | null;
  priceKobo: number;
  compareAtPriceKobo: number | null;
  requestedQuantity: number;
  quantity: number;
  maxQuantity: number;
  lineTotalKobo: number;
  status: LineStatus;
};

export type Quote = {
  lines: QuoteLine[];
  itemCount: number;
  subtotalKobo: number;
  canCheckout: boolean;
};