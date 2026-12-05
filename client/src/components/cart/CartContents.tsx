import { Link } from 'react-router-dom';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { useCart } from '@/store/cart';
import { useCartQuote } from '@/hooks/useCartQuote';
import { useMoney } from '@/hooks/useMoney';
import { formatMoney } from '@/lib/money';
import ProductImage from '@/components/catalogue/ProductImage';
import ErrorState from '@/components/ui/ErrorState';
import type { QuoteLine } from '@/types/cart';

type CartContentsProps = {
  inDrawer?: boolean;
};

export default function CartContents({ inDrawer = false }: CartContentsProps) {
  const { items, quote, query } = useCartQuote();
  const closeDrawer = useCart((s) => s.closeDrawer);

  // Formats an amount that's already in the quote's currency (e.g. cents for USD)
  const money = (minor: number) =>
    quote ? `${quote.chargeable ? '' : '≈ '}${formatMoney(minor, quote.currency)}` : '';

  if (items.length === 0) {
    return (
      <div className="py-10 text-center">
        <p className="text-title font-semibold">Your bag is empty</p>
        <p className="mt-2 text-muted">Go big. Add something.</p>
        <Link
          to="/shop"
          onClick={closeDrawer}
          className="mt-6 inline-flex h-12 items-center rounded-full bg-sky px-6 font-semibold"
        >
          Shop gaming gear
        </Link>
      </div>
    );
  }

  if (query.isPending) {
    return (
      <div className="animate-pulse space-y-4">
        {items.map((i) => (
          <div key={i.variantId} className="h-24 rounded-card bg-surface" />
        ))}
      </div>
    );
  }

  if (query.isError || !quote) return <ErrorState onRetry={() => query.refetch()} />;

  // Lines whose price changed since they were added and the shopper hasn't confirmed yet
  const unconfirmedPriceChanges = quote.lines.filter((line) => {
    const stored = items.find((i) => i.variantId === line.variantId);
    return line.status !== 'unavailable' && stored && stored.priceKoboAtAdd !== line.priceKobo;
  }).length;

  const canProceed = quote.canCheckout && unconfirmedPriceChanges === 0;

  return (
    <div className={inDrawer ? '' : 'lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-10'}>
      <ul className="divide-y divide-line">
        {quote.lines.map((line) => (
          <CartLine key={line.variantId} line={line} money={money} />
        ))}
      </ul>

      <aside className={`mt-6 rounded-card bg-white p-5 shadow-card ${inDrawer ? '' : 'lg:sticky lg:top-28 lg:mt-0'}`}>
        <div className="flex items-baseline justify-between">
          <span className="font-semibold">Subtotal</span>
          <span className="text-xl font-semibold">{money(quote.subtotal)}</span>
        </div>
        <p className="mt-1 text-sm text-muted">Prices include VAT. Delivery and discounts are added at checkout.</p>

        {!canProceed && (
          <p className="mt-4 rounded-xl bg-surface p-3 text-sm">
            {unconfirmedPriceChanges > 0
              ? 'Please confirm the price changes above to continue.'
              : 'Remove unavailable items to continue.'}
          </p>
        )}

        {canProceed ? (
          <Link
            to="/checkout"
            onClick={closeDrawer}
            className="mt-5 flex h-14 items-center justify-center rounded-full bg-sky font-semibold"
          >
            Checkout
          </Link>
        ) : (
          <button type="button" disabled className="mt-5 h-14 w-full rounded-full bg-line font-semibold text-muted">
            Checkout
          </button>
        )}

        {inDrawer && (
          <Link
            to="/cart"
            onClick={closeDrawer}
            className="mt-3 flex h-12 items-center justify-center rounded-full border border-navy font-semibold"
          >
            View bag
          </Link>
        )}
      </aside>
    </div>
  );
}

type CartLineProps = {
  line: QuoteLine;
  money: (minor: number) => string; // formats amounts already in the quote's currency
};

function CartLine({ line, money }: CartLineProps) {
  const { format } = useMoney(); // converts naira amounts (used for the price-change message)
  const stored = useCart((s) => s.items.find((i) => i.variantId === line.variantId));
  const setQuantity = useCart((s) => s.setQuantity);
  const remove = useCart((s) => s.remove);
  const acceptPrice = useCart((s) => s.acceptPrice);
  const closeDrawer = useCart((s) => s.closeDrawer);

  const sellable = line.status === 'ok' || line.status === 'reduced';
  const priceChanged = sellable && stored !== undefined && stored.priceKoboAtAdd !== line.priceKobo;
  const name = line.productName ?? 'This item';

  return (
    <li className="flex gap-4 py-5">
      <div className="size-20 shrink-0 overflow-hidden rounded-xl bg-surface sm:size-24">
        <ProductImage src={line.imageUrl} alt="" className="size-full p-2" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex justify-between gap-3">
          <div className="min-w-0">
            {line.productSlug ? (
              <Link to={`/p/${line.productSlug}`} onClick={closeDrawer} className="font-semibold hover:underline">
                {name}
              </Link>
            ) : (
              <p className="font-semibold">{name}</p>
            )}
            {line.variantName && <p className="text-sm text-muted">{line.variantName}</p>}
          </div>
          {/* Line total = unit price × quantity, in the quote's currency */}
          {sellable && <p className="shrink-0 font-semibold">{money(line.lineTotal)}</p>}
        </div>

        {/* Status messages */}
        {line.status === 'unavailable' && <p className="text-sm text-error">No longer available. Please remove it.</p>}
        {line.status === 'out_of_stock' && <p className="text-sm text-error">Out of stock. Please remove it.</p>}
        {line.status === 'reduced' && (
          <p className="text-sm text-warning">
            Only {line.maxQuantity} available. Quantity updated to {line.quantity}.
          </p>
        )}
        {priceChanged && stored && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-surface p-3 text-sm">
            <span>
              {/* Both prices are per item, so they're comparable */}
              Price changed from {format(stored.priceKoboAtAdd)} to <strong>{format(line.priceKobo)}</strong>
            </span>
            <button
              type="button"
              onClick={() => acceptPrice(line.variantId, line.priceKobo)}
              className="font-semibold underline underline-offset-4"
            >
              OK
            </button>
          </div>
        )}

        <div className="mt-auto flex items-center justify-between gap-3">
          {sellable ? (
            <div className="flex items-center rounded-full border border-line bg-white">
              <button
                type="button"
                onClick={() => setQuantity(line.variantId, line.quantity - 1)}
                disabled={line.quantity <= 1}
                aria-label={`Decrease quantity of ${name}`}
                className="grid size-11 place-items-center disabled:opacity-30"
              >
                <Minus size={16} />
              </button>
              <span className="w-8 text-center font-semibold" aria-live="polite">
                {line.quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity(line.variantId, line.quantity + 1)}
                disabled={line.quantity >= line.maxQuantity}
                aria-label={`Increase quantity of ${name}`}
                className="grid size-11 place-items-center disabled:opacity-30"
              >
                <Plus size={16} />
              </button>
            </div>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={() => remove(line.variantId)}
            aria-label={`Remove ${name}`}
            className="grid size-11 place-items-center rounded-full text-muted hover:bg-navy/5 hover:text-error"
          >
            <Trash2 size={18} />
          </button>
        </div>
      </div>
    </li>
  );
}