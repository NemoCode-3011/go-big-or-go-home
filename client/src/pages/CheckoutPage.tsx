import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ChevronDown, Lock, Tag, X } from 'lucide-react';
import { formatMoney, koboTo } from '@/lib/money';
import { NIGERIAN_STATES, PHONE_PATTERN, formatPhone } from '@/lib/nigeria';
import { useMe } from '@/hooks/useAuth';
import { useAddresses } from '@/hooks/useAddresses';
import { useCartQuote } from '@/hooks/useCartQuote';
import { useCurrencies } from '@/hooks/useMoney';
import { useCurrency } from '@/store/currency';
import type { Quote } from '@/types/cart';
import ProductImage from '@/components/catalogue/ProductImage';
import Button from '@/components/ui/Button';
import ErrorState from '@/components/ui/ErrorState';
import SelectField from '@/components/ui/SelectField';
import TextField from '@/components/ui/TextField';

const phone = z
  .string()
  .transform((v) => v.replace(/[\s-]/g, ''))
  .pipe(z.string().regex(PHONE_PATTERN, 'Enter a valid Nigerian phone number'));

const schema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  fullName: z.string().trim().min(1, 'Enter the recipient’s name'),
  phone,
  line1: z.string().trim().min(1, 'Enter the street address'),
  line2: z.string().trim(),
  city: z.string().trim().min(1, 'Enter the city or town'),
  state: z.string().min(1, 'Choose a state'),
});
type Values = z.infer<typeof schema>;

const card = 'rounded-card bg-white p-5 shadow-card sm:p-6';
const sectionTitle = 'text-title font-semibold';

export default function CheckoutPage() {
  const { data: me } = useMe();
  const user = me?.data ?? null;
  const { data: addressData } = useAddresses(Boolean(user));
  const addresses = addressData?.data ?? [];

  // Currency: pay in the chosen one if we can charge it; otherwise pick USD or NGN
  const displayCurrency = useCurrency((s) => s.currency);
  const { data: currencyData } = useCurrencies();
  const currencies = currencyData?.data ?? [];
  const display = currencies.find((c) => c.code === displayCurrency);
  const displayChargeable = display?.canCharge ?? true;
  const [payCurrency, setPayCurrency] = useState<'USD' | 'NGN'>('USD');
  const chargeCurrency = displayChargeable ? displayCurrency : payCurrency;

  // Address: a saved one (by id) or "new"
  const [addressChoice, setAddressChoice] = useState<number | 'new'>('new');
  useEffect(() => {
    const preferred = addresses.find((a) => a.isDefault) ?? addresses[0];
    if (preferred) setAddressChoice(preferred.id);
  }, [addressData]); // run when the saved addresses arrive
  const savedAddress = addresses.find((a) => a.id === addressChoice);

  const { register, handleSubmit, watch, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    values: {
      // "values" (not defaultValues) refills the form once the user loads
      email: user?.email ?? '',
      fullName: user ? `${user.firstName} ${user.lastName}` : '',
      phone: user?.phone ? formatPhone(user.phone) : '',
      line1: '',
      line2: '',
      city: '',
      state: '',
    },
    resetOptions: { keepDirtyValues: true }, // don't wipe what the shopper already typed
  });

  // Discount code
  const [codeInput, setCodeInput] = useState('');
  const [appliedCode, setAppliedCode] = useState<string | undefined>();

  const state = savedAddress?.state ?? watch('state');
  const { items, quote, query } = useCartQuote({
    currency: chargeCurrency,
    state: state || undefined,
    discountCode: appliedCode,
  });

  const [submitted, setSubmitted] = useState(false);

  if (items.length === 0) {
    return (
      <div className="container-page section-space text-center">
        <h1 className="font-display text-section font-black uppercase italic">Your bag is empty</h1>
        <Link to="/shop" className="mt-6 inline-flex h-12 items-center rounded-full bg-sky px-6 font-semibold">
          Shop gaming gear
        </Link>
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="container-page py-14">
        <ErrorState onRetry={() => query.refetch()} />
      </div>
    );
  }

  function applyCode(e: FormEvent) {
    e.preventDefault();
    const code = codeInput.trim().toUpperCase();
    if (code) setAppliedCode(code);
  }

  // Saved addresses skip the address fields, so only check the contact fields then
  const onSubmit = handleSubmit(
    () => setSubmitted(true),
    (errs) => {
      const onlyAddressErrors = Object.keys(errs).every((k) => ['fullName', 'phone', 'line1', 'line2', 'city', 'state'].includes(k));
      if (savedAddress && onlyAddressErrors && !errs.email) setSubmitted(true);
    },
  );

  const gbpRate = currencies.find((c) => c.code === displayCurrency);
  const approxTotal =
    quote && !displayChargeable && gbpRate ? formatMoney(koboTo(gbpRate, quote.totalKobo), gbpRate.code) : null;
  const canPay = Boolean(quote?.canCheckout && quote.delivery);

  return (
    <div className="container-page py-8 lg:py-12">
      <h1 className="font-display text-section font-black uppercase italic">Checkout</h1>
      {!user && (
        <p className="mt-2 text-muted">
          Have an account?{' '}
          <Link to="/login?next=/checkout" className="font-semibold text-navy underline underline-offset-4">Sign in</Link>{' '}
          for faster checkout.
        </p>
      )}

      {/* Mobile: collapsible summary at the top. <details> opens and closes with no JavaScript */}
      {quote && (
        <details className="group mt-6 rounded-card bg-white shadow-card lg:hidden">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-5 font-semibold">
            <span className="flex items-center gap-2">
              Show order summary <ChevronDown size={18} className="transition group-open:rotate-180" aria-hidden="true" />
            </span>
            <span>{formatMoney(quote.total, quote.currency)}</span>
          </summary>
          <div className="border-t border-line p-5">
            <Summary quote={quote} approxTotal={approxTotal} />
          </div>
        </details>
      )}

      <form onSubmit={onSubmit} noValidate className="mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-10">
        <div className="space-y-6">
          {/* 1. Contact */}
          <section className={card}>
            <h2 className={sectionTitle}>Contact</h2>
            <TextField
              label="Email"
              type="email"
              autoComplete="email"
              readOnly={Boolean(user)}
              hint={user ? 'Your order updates go here.' : 'We’ll send your order confirmation here.'}
              error={errors.email?.message}
              className="mt-5"
              {...register('email')}
            />
          </section>

          {/* 2. Delivery address */}
          <section className={card}>
            <h2 className={sectionTitle}>Delivery address</h2>
            <p className="mt-1 text-sm text-muted">We deliver anywhere in Nigeria.</p>

            {addresses.length > 0 && (
              <fieldset className="mt-5 space-y-3">
                <legend className="sr-only">Choose an address</legend>
                {addresses.map((a) => (
                  <label
                    key={a.id}
                    className={`flex cursor-pointer gap-3 rounded-xl border-2 p-4 ${addressChoice === a.id ? 'border-navy' : 'border-line'}`}
                  >
                    <input
                      type="radio"
                      name="address"
                      checked={addressChoice === a.id}
                      onChange={() => setAddressChoice(a.id)}
                      className="mt-1 size-5 accent-navy"
                    />
                    <span className="text-sm">
                      <span className="font-semibold">{a.fullName}</span>
                      <br />
                      {a.line1}, {a.city}, {a.state} · {formatPhone(a.phone)}
                    </span>
                  </label>
                ))}
                <label className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 p-4 ${addressChoice === 'new' ? 'border-navy' : 'border-line'}`}>
                  <input
                    type="radio"
                    name="address"
                    checked={addressChoice === 'new'}
                    onChange={() => setAddressChoice('new')}
                    className="size-5 accent-navy"
                  />
                  <span className="text-sm font-semibold">Use a new address</span>
                </label>
              </fieldset>
            )}

            {addressChoice === 'new' && (
              <div className="mt-5 space-y-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <TextField label="Full name" autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
                  <TextField label="Phone" type="tel" autoComplete="tel" placeholder="0803 123 4567" error={errors.phone?.message} {...register('phone')} />
                </div>
                <TextField label="Address" autoComplete="address-line1" error={errors.line1?.message} {...register('line1')} />
                <TextField label="Apartment, landmark (optional)" autoComplete="address-line2" {...register('line2')} />
                <div className="grid gap-5 sm:grid-cols-2">
                  <TextField label="City or town" autoComplete="address-level2" error={errors.city?.message} {...register('city')} />
                  <SelectField label="State" autoComplete="address-level1" error={errors.state?.message} {...register('state')}>
                    <option value="">Choose a state</option>
                    {NIGERIAN_STATES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </SelectField>
                </div>
              </div>
            )}
          </section>

          {/* 3. Delivery */}
          <section className={card}>
            <h2 className={sectionTitle}>Delivery</h2>
            {!state ? (
              <p className="mt-3 text-sm text-muted">Choose a state to see the delivery fee.</p>
            ) : quote?.deliveryError ? (
              <p className="mt-3 text-sm text-error">{quote.deliveryError}</p>
            ) : quote?.delivery ? (
              <div className="mt-4 flex items-center justify-between rounded-xl border-2 border-navy p-4 text-sm">
                <span>
                  <span className="font-semibold">Standard delivery · {quote.delivery.zone}</span>
                  <br />
                  <span className="text-muted">{quote.delivery.minDays}–{quote.delivery.maxDays} working days</span>
                </span>
                <span className="font-semibold">{formatMoney(quote.deliveryFee ?? 0, quote.currency)}</span>
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted">Working out delivery…</p>
            )}
          </section>

          {/* 4. Payment currency (only when the shopper browses in a currency we can't charge) */}
          {!displayChargeable && (
            <section className={card}>
              <h2 className={sectionTitle}>Pay in</h2>
              <p className="mt-1 text-sm text-muted">
                Prices in {displayCurrency} are a guide. Choose the currency you’ll be charged in.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {(['USD', 'NGN'] as const).map((code) => (
                  <label
                    key={code}
                    className={`flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 font-semibold ${payCurrency === code ? 'border-navy' : 'border-line'}`}
                  >
                    <input
                      type="radio"
                      name="payCurrency"
                      checked={payCurrency === code}
                      onChange={() => setPayCurrency(code)}
                      className="size-4 accent-navy"
                    />
                    {code}
                  </label>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Desktop summary: sticky on the right */}
        <aside className="mt-6 space-y-4 lg:sticky lg:top-28 lg:mt-0">
          <div className={`${card} hidden lg:block`}>
            {quote ? <Summary quote={quote} approxTotal={approxTotal} /> : <div className="h-60 animate-pulse rounded-xl bg-surface" />}
          </div>

          {/* Discount code */}
          <div className={card}>
            {quote?.appliedDiscount ? (
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2 font-semibold">
                  <Tag size={16} aria-hidden="true" /> {quote.appliedDiscount.code} applied
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAppliedCode(undefined);
                    setCodeInput('');
                  }}
                  aria-label="Remove discount code"
                  className="grid size-11 place-items-center rounded-full hover:bg-navy/5"
                >
                  <X size={18} />
                </button>
              </div>
            ) : (
              <div>
                <label htmlFor="discount" className="block text-sm font-semibold">Discount code</label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    id="discount"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && applyCode(e)}
                    className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-white px-4 uppercase outline-none focus:border-navy"
                  />
                  <Button type="button" variant="secondary" onClick={applyCode} className="h-12">Apply</Button>
                </div>
                {appliedCode && quote?.discountError && (
                  <p role="alert" className="mt-2 text-sm text-error">{quote.discountError}</p>
                )}
              </div>
            )}
          </div>

          {/* Pay */}
          <div className={card}>
            <Button type="submit" disabled={!canPay} className="w-full">
              <Lock size={18} aria-hidden="true" />
              Pay {quote ? formatMoney(quote.total, quote.currency) : ''}
            </Button>
            {!quote?.canCheckout && quote && (
              <p className="mt-3 text-sm text-error">
                Some items in your bag need attention. <Link to="/cart" className="underline">Review bag</Link>
              </p>
            )}
            {submitted ? (
              <p role="status" className="mt-3 text-sm text-success">Details look good. Payment is added in the next step (6B).</p>
            ) : (
              <p className="mt-3 text-center text-xs text-muted">Portfolio demo: no real payment is taken.</p>
            )}
          </div>
        </aside>
      </form>
    </div>
  );
}

type SummaryProps = { quote: Quote; approxTotal: string | null };

function Summary({ quote, approxTotal }: SummaryProps) {
  const money = (minor: number) => formatMoney(minor, quote.currency);

  return (
    <div>
      <h2 className="sr-only">Order summary</h2>
      <ul className="space-y-4">
        {quote.lines
          .filter((l) => l.quantity > 0)
          .map((line) => (
            <li key={line.variantId} className="flex items-center gap-3 text-sm">
              <div className="relative size-16 shrink-0 rounded-xl bg-surface">
                <ProductImage src={line.imageUrl} alt="" className="size-full p-1.5" />
                <span className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-navy text-xs font-semibold text-ice">
                  {line.quantity}
                </span>
              </div>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 font-semibold">{line.productName}</span>
                {line.variantName && <span className="text-muted">{line.variantName}</span>}
              </span>
              <span className="font-semibold">{money(line.lineTotal)}</span>
            </li>
          ))}
      </ul>

      <dl className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">Subtotal</dt>
          <dd>{money(quote.subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Delivery</dt>
          <dd>{quote.deliveryFee === null ? '—' : money(quote.deliveryFee)}</dd>
        </div>
        {quote.discount > 0 && (
          <div className="flex justify-between text-success">
            <dt>Discount ({quote.appliedDiscount?.code})</dt>
            <dd>−{money(quote.discount)}</dd>
          </div>
        )}
        <div className="flex items-baseline justify-between border-t border-line pt-3 text-base font-semibold">
          <dt>Total</dt>
          <dd className="text-xl">{money(quote.total)}</dd>
        </div>
        {approxTotal && <p className="text-right text-xs text-muted">≈ {approxTotal}</p>}
        <p className="text-xs text-muted">Prices include VAT.</p>
      </dl>
    </div>
  );
}