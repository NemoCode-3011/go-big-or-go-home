import { findCartVariants } from '../models/cart.model';
import { findCurrency } from '../models/currency.model';
import { findZoneForState } from '../models/delivery.model';
import { findDiscountByCode } from '../models/discount.model';
import type { Discount } from '../models/discount.model';
import { formatMoney, koboTo } from '../utils/money';
import type { Rate } from '../utils/money';
import type { QuoteInput } from '../validators/cart.validator';

export const MAX_PER_LINE = 10;

export type LineStatus = 'ok' | 'reduced' | 'out_of_stock' | 'unavailable';

// Amounts without "Kobo" in the name are in the quote's currency (smallest unit)
export type QuoteLine = {
  variantId: number;
  productName: string | null;
  productSlug: string | null;
  variantName: string | null;
  imageUrl: string | null;
  priceKobo: number; // price in naira, used to spot price changes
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
  ngnPerUnit: number; // the rate used, so checkout can lock it
  chargeable: boolean;
  lines: QuoteLine[];
  itemCount: number;
  subtotal: number;
  deliveryFee: number | null;
  discount: number;
  total: number;
  subtotalKobo: number; // naira equivalents, for records and analytics
  deliveryFeeKobo: number | null;
  discountKobo: number;
  totalKobo: number;
  delivery: { zone: string; minDays: number; maxDays: number } | null;
  deliveryError: string | null;
  appliedDiscount: { code: string; type: 'percentage' | 'fixed'; value: number } | null;
  discountError: string | null;
  canCheckout: boolean;
};

type QuoteOptions = Omit<QuoteInput, 'items'>;

const NGN: Rate & { canCharge: boolean } = { code: 'NGN', ngnPerUnit: 1, canCharge: true };

// Returns why a code can't be used, or null if it can
function discountProblem(d: Discount | null, subtotalKobo: number, rate: Rate): string | null {
  const now = Date.now();
  if (!d || !d.isActive) return 'This code isn’t valid.';
  if (d.startsAt && d.startsAt.getTime() > now) return 'This code isn’t active yet.';
  if (d.endsAt && d.endsAt.getTime() < now) return 'This code has expired.';
  if (d.usageLimit !== null && d.usedCount >= d.usageLimit) return 'This code has been fully used.';
  if (subtotalKobo < d.minSubtotalKobo) {
    return `Spend at least ${formatMoney(koboTo(rate, d.minSubtotalKobo), rate.code)} to use this code.`;
  }
  return null;
}

export async function buildQuote(items: QuoteInput['items'], options: QuoteOptions = {}): Promise<Quote> {
  // 1. Currency (unknown or inactive → naira)
  const rate = (options.currency && (await findCurrency(options.currency))) || NGN;

  // 2. Lines
  const requested = new Map<number, number>();
  for (const item of items) {
    requested.set(item.variantId, (requested.get(item.variantId) ?? 0) + item.quantity);
  }
  const variants = await findCartVariants([...requested.keys()]);
  const byId = new Map(variants.map((v) => [v.variantId, v]));

  const lines: QuoteLine[] = [...requested].map(([variantId, requestedQuantity]) => {
    const v = byId.get(variantId);
    if (!v || !v.purchasable) {
      return {
        variantId,
        productName: v?.productName ?? null,
        productSlug: v?.productSlug ?? null,
        variantName: null,
        imageUrl: v?.imageUrl ?? null,
        priceKobo: 0,
        unitPrice: 0,
        compareAtPrice: null,
        requestedQuantity,
        quantity: 0,
        maxQuantity: 0,
        lineTotal: 0,
        status: 'unavailable',
      };
    }

    const maxQuantity = Math.min(MAX_PER_LINE, v.stock);
    const quantity = Math.min(requestedQuantity, maxQuantity);
    const unitPrice = koboTo(rate, v.priceKobo); // convert the unit price FIRST…

    return {
      variantId,
      productName: v.productName,
      productSlug: v.productSlug,
      variantName: v.variantCount > 1 ? v.variantName : null,
      imageUrl: v.imageUrl,
      priceKobo: v.priceKobo,
      unitPrice,
      compareAtPrice: v.compareAtPriceKobo ? koboTo(rate, v.compareAtPriceKobo) : null,
      requestedQuantity,
      quantity,
      maxQuantity,
      lineTotal: unitPrice * quantity, // …then multiply, so lines always add up to the total
      status: maxQuantity === 0 ? 'out_of_stock' : quantity < requestedQuantity ? 'reduced' : 'ok',
    };
  });

  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const subtotalKobo = lines.reduce((sum, l) => sum + l.priceKobo * l.quantity, 0);

  // 3. Delivery
  let delivery: Quote['delivery'] = null;
  let deliveryFee: number | null = null;
  let deliveryFeeKobo: number | null = null;
  let deliveryError: string | null = null;
  if (options.state) {
    const zone = await findZoneForState(options.state);
    if (zone) {
      delivery = { zone: zone.name, minDays: zone.minDays, maxDays: zone.maxDays };
      deliveryFeeKobo = zone.feeKobo;
      deliveryFee = koboTo(rate, zone.feeKobo);
    } else {
      deliveryError = 'We don’t deliver to this state yet.';
    }
  }

  // 4. Discount (applies to the subtotal only, never delivery)
  let discount = 0;
  let discountKobo = 0;
  let appliedDiscount: Quote['appliedDiscount'] = null;
  let discountError: string | null = null;
  if (options.discountCode) {
    const d = await findDiscountByCode(options.discountCode);
    discountError = discountProblem(d, subtotalKobo, rate);
    if (d && !discountError) {
      if (d.type === 'percentage') {
        discount = Math.floor((subtotal * d.value) / 100); // round discounts DOWN
        discountKobo = Math.floor((subtotalKobo * d.value) / 100);
      } else {
        discount = Math.min(koboTo(rate, d.value, 'down'), subtotal);
        discountKobo = Math.min(d.value, subtotalKobo);
      }
      appliedDiscount = { code: d.code, type: d.type, value: d.value };
    }
  }

  return {
    currency: rate.code,
    ngnPerUnit: rate.ngnPerUnit,
    chargeable: 'canCharge' in rate ? Boolean(rate.canCharge) : true,
    lines,
    itemCount: lines.reduce((sum, l) => sum + l.quantity, 0),
    subtotal,
    deliveryFee,
    discount,
    total: Math.max(subtotal + (deliveryFee ?? 0) - discount, 0),
    subtotalKobo,
    deliveryFeeKobo,
    discountKobo,
    totalKobo: Math.max(subtotalKobo + (deliveryFeeKobo ?? 0) - discountKobo, 0),
    delivery,
    deliveryError,
    appliedDiscount,
    discountError,
    canCheckout: lines.length > 0 && lines.every((l) => l.status === 'ok' || l.status === 'reduced'),
  };
}