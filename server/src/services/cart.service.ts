import { findCartVariants } from '../models/cart.model';
import type { QuoteInput } from '../validators/cart.validator';

export const MAX_PER_LINE = 10;

export type LineStatus = 'ok' | 'reduced' | 'out_of_stock' | 'unavailable';

export type QuoteLine = {
  variantId: number;
  productName: string | null;
  productSlug: string | null;
  variantName: string | null; // null when the product has only one variant
  imageUrl: string | null;
  priceKobo: number;
  compareAtPriceKobo: number | null;
  requestedQuantity: number;
  quantity: number; // what we can actually sell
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

export async function buildQuote(items: QuoteInput['items']): Promise<Quote> {
  // Combine duplicate variants: [{id 5, qty 1}, {id 5, qty 2}] → id 5, qty 3
  const requested = new Map<number, number>();
  for (const item of items) {
    requested.set(item.variantId, (requested.get(item.variantId) ?? 0) + item.quantity);
  }

  const variants = await findCartVariants([...requested.keys()]);
  const byId = new Map(variants.map((v) => [v.variantId, v]));

  const lines: QuoteLine[] = [...requested].map(([variantId, requestedQuantity]) => {
    const v = byId.get(variantId);

    // Deleted, deactivated or unpublished since it was added
    if (!v || !v.purchasable) {
      return {
        variantId,
        productName: v?.productName ?? null,
        productSlug: v?.productSlug ?? null,
        variantName: null,
        imageUrl: v?.imageUrl ?? null,
        priceKobo: 0,
        compareAtPriceKobo: null,
        requestedQuantity,
        quantity: 0,
        maxQuantity: 0,
        lineTotalKobo: 0,
        status: 'unavailable',
      };
    }

    const maxQuantity = Math.min(MAX_PER_LINE, v.stock);
    const quantity = Math.min(requestedQuantity, maxQuantity);
    const status: LineStatus =
      maxQuantity === 0 ? 'out_of_stock' : quantity < requestedQuantity ? 'reduced' : 'ok';

    return {
      variantId,
      productName: v.productName,
      productSlug: v.productSlug,
      variantName: v.variantCount > 1 ? v.variantName : null,
      imageUrl: v.imageUrl,
      priceKobo: v.priceKobo,
      compareAtPriceKobo: v.compareAtPriceKobo,
      requestedQuantity,
      quantity,
      maxQuantity,
      lineTotalKobo: v.priceKobo * quantity,
      status,
    };
  });

  return {
    lines,
    itemCount: lines.reduce((sum, l) => sum + l.quantity, 0),
    subtotalKobo: lines.reduce((sum, l) => sum + l.lineTotalKobo, 0),
    canCheckout: lines.length > 0 && lines.every((l) => l.status === 'ok' || l.status === 'reduced'),
  };
}