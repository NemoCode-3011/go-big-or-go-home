import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Lock, Tag, X } from "lucide-react";
import { ApiError, apiPost } from "@/lib/api";
import { formatMoney, koboTo } from "@/lib/money";
import { NIGERIAN_STATES, PHONE_PATTERN, formatPhone } from "@/lib/nigeria";
import { useMe } from "@/hooks/useAuth";
import { useAddresses } from "@/hooks/useAddresses";
import { useCartQuote } from "@/hooks/useCartQuote";
import { useCurrencies } from "@/hooks/useMoney";
import { useCurrency } from "@/store/currency";
import type { Quote } from "@/types/cart";
import FormError from "@/components/auth/FormError";
import ProductImage from "@/components/catalogue/ProductImage";
import Button from "@/components/ui/Button";
import ErrorState from "@/components/ui/ErrorState";
import SelectField from "@/components/ui/SelectField";
import TextField from "@/components/ui/TextField";
import { uuid } from "@/lib/uuid";
const phone = z
  .string()
  .transform((v) => v.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(PHONE_PATTERN, "Enter a valid Nigerian phone number"));

const schema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  fullName: z.string().trim().min(1, "Enter the recipient’s name"),
  phone,
  line1: z.string().trim().min(1, "Enter the street address"),
  line2: z.string().trim(),
  city: z.string().trim().min(1, "Enter the city or town"),
  state: z.string().min(1, "Choose a state"),
});
type Values = z.infer<typeof schema>;

type AddressPayload = {
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
};

const card = "rounded-card bg-white p-5 shadow-card sm:p-6";
const sectionTitle = "text-title font-semibold";

export default function CheckoutPage() {
  const queryClient = useQueryClient();
  const { data: me } = useMe();
  const user = me?.data ?? null;
  const { data: addressData } = useAddresses(Boolean(user));
  const addresses = addressData?.data ?? [];

  // Currency: pay in the chosen one if we can charge it; otherwise USD or NGN
  const displayCurrency = useCurrency((s) => s.currency);
  const { data: currencyData } = useCurrencies();
  const currencies = currencyData?.data ?? [];
  const display = currencies.find((c) => c.code === displayCurrency);
  const displayChargeable = display?.canCharge ?? true;
  const [payCurrency, setPayCurrency] = useState<"USD" | "NGN">("USD");
  const chargeCurrency = displayChargeable ? displayCurrency : payCurrency;

  // Address: a saved one (by id) or "new"
  // Until they choose, the default saved address is picked for them (or "new" if they have none)
  const [pickedAddress, setAddressChoice] = useState<number | "new" | null>(null);
  const preferred = addresses.find((a) => a.isDefault) ?? addresses[0];
  const addressChoice = pickedAddress ?? preferred?.id ?? "new";
  const savedAddress = addresses.find((a) => a.id === addressChoice);

  const {
    register,
    handleSubmit,
    control,
    trigger,
    getValues,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    values: {
      email: user?.email ?? "",
      fullName: user ? `${user.firstName} ${user.lastName}` : "",
      phone: user?.phone ? formatPhone(user.phone) : "",
      line1: "",
      line2: "",
      city: "",
      state: "",
    },
    resetOptions: { keepDirtyValues: true },
  });

  // Discount code
  const [codeInput, setCodeInput] = useState("");
  const [appliedCode, setAppliedCode] = useState<string | undefined>();

  const typedState = useWatch({ control, name: "state" }); // re-renders as they pick a state, for delivery
  const state = savedAddress?.state ?? typedState;
  const { items, quote, query } = useCartQuote({
    currency: chargeCurrency,
    state: state || undefined,
    discountCode: appliedCode,
  });

  // One idempotency key per checkout attempt. Repeated presses of Pay reuse it,
  // so the server returns the same order instead of creating another.
  const [idempotencyKey, setIdempotencyKey] = useState(() => uuid());

  const pay = useMutation({
    mutationFn: (payload: unknown) =>
      apiPost<{ data: { reference: string; authorizationUrl: string } }>(
        "/checkout",
        payload,
      ),
    onSuccess: (res) => {
      window.location.assign(res.data.authorizationUrl); // leave the site for Paystack's payment page
    },
    onError: (err) => {
      // The server clearly said no → the next press is a fresh attempt with a new key.
      // A network error (status 0) is different: the order MAY exist, so keep the key.
      if (err instanceof ApiError && err.status !== 0)
        setIdempotencyKey(uuid());
      if (
        err instanceof ApiError &&
        [
          "PRICE_CHANGED",
          "STOCK_CHANGED",
          "OUT_OF_STOCK",
          "DISCOUNT_INVALID",
        ].includes(err.code)
      ) {
        queryClient.invalidateQueries({ queryKey: ["cart-quote"] }); // fetch the new numbers
      }
    },
  });

  if (items.length === 0) {
    return (
      <div className="container-page section-space text-center">
        <h1 className="font-display text-section font-black uppercase italic">
          Your bag is empty
        </h1>
        <Link
          to="/shop"
          className="mt-6 inline-flex h-12 items-center rounded-full bg-sky px-6 font-semibold"
        >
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

  function startPayment(email: string, address: AddressPayload) {
    if (!quote) return;
    pay.mutate({
      idempotencyKey,
      items: items.map(({ variantId, quantity }) => ({ variantId, quantity })),
      currency: chargeCurrency,
      email,
      address,
      discountCode: quote.appliedDiscount?.code,
      expectedTotal: quote.total, // the server refuses if its total differs
    });
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (savedAddress) {
      // Saved address: only the email field needs checking
      if (await trigger("email")) {
        startPayment(getValues("email"), {
          fullName: savedAddress.fullName,
          phone: savedAddress.phone,
          line1: savedAddress.line1,
          line2: savedAddress.line2,
          city: savedAddress.city,
          state: savedAddress.state,
        });
      }
    } else {
      await handleSubmit((v) =>
        startPayment(v.email, {
          fullName: v.fullName,
          phone: v.phone,
          line1: v.line1,
          line2: v.line2 || null,
          city: v.city,
          state: v.state,
        }),
      )();
    }
  }

  const displayRate = currencies.find((c) => c.code === displayCurrency);
  const approxTotal =
    quote && !displayChargeable && displayRate
      ? formatMoney(koboTo(displayRate, quote.totalKobo), displayRate.code)
      : null;
  const canPay = Boolean(quote?.canCheckout && quote.delivery);
  const redirecting = pay.isPending || pay.isSuccess; // keep the spinner until Paystack loads

  return (
    <div className="container-page py-8 lg:py-12">
      <h1 className="font-display text-section font-black uppercase italic">
        Checkout
      </h1>
      {!user && (
        <p className="mt-2 text-muted">
          Have an account?{" "}
          <Link
            to="/login?next=/checkout"
            className="font-semibold text-navy underline underline-offset-4"
          >
            Sign in
          </Link>{" "}
          for faster checkout.
        </p>
      )}

      {quote && (
        <details className="group mt-6 rounded-card bg-white shadow-card lg:hidden">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-5 font-semibold">
            <span className="flex items-center gap-2">
              Show order summary{" "}
              <ChevronDown
                size={18}
                className="transition group-open:rotate-180"
                aria-hidden="true"
              />
            </span>
            <span>{formatMoney(quote.total, quote.currency)}</span>
          </summary>
          <div className="border-t border-line p-5">
            <Summary quote={quote} approxTotal={approxTotal} />
          </div>
        </details>
      )}

      <form
        onSubmit={onSubmit}
        noValidate
        className="mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-10"
      >
        <div className="space-y-6">
          <section className={card}>
            <h2 className={sectionTitle}>Contact</h2>
            <TextField
              label="Email"
              type="email"
              autoComplete="email"
              readOnly={Boolean(user)}
              hint={
                user
                  ? "Your order updates go here."
                  : "We’ll send your order confirmation here."
              }
              error={errors.email?.message}
              className="mt-5"
              {...register("email")}
            />
          </section>

          <section className={card}>
            <h2 className={sectionTitle}>Delivery address</h2>
            <p className="mt-1 text-sm text-muted">
              We deliver anywhere in Nigeria.
            </p>

            {addresses.length > 0 && (
              <fieldset className="mt-5 space-y-3">
                <legend className="sr-only">Choose an address</legend>
                {addresses.map((a) => (
                  <label
                    key={a.id}
                    className={`flex cursor-pointer gap-3 rounded-xl border-2 p-4 ${addressChoice === a.id ? "border-navy" : "border-line"}`}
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
                <label
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 p-4 ${addressChoice === "new" ? "border-navy" : "border-line"}`}
                >
                  <input
                    type="radio"
                    name="address"
                    checked={addressChoice === "new"}
                    onChange={() => setAddressChoice("new")}
                    className="size-5 accent-navy"
                  />
                  <span className="text-sm font-semibold">
                    Use a new address
                  </span>
                </label>
              </fieldset>
            )}

            {addressChoice === "new" && (
              <div className="mt-5 space-y-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <TextField
                    label="Full name"
                    autoComplete="name"
                    error={errors.fullName?.message}
                    {...register("fullName")}
                  />
                  <TextField
                    label="Phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="0803 123 4567"
                    error={errors.phone?.message}
                    {...register("phone")}
                  />
                </div>
                <TextField
                  label="Address"
                  autoComplete="address-line1"
                  error={errors.line1?.message}
                  {...register("line1")}
                />
                <TextField
                  label="Apartment, landmark (optional)"
                  autoComplete="address-line2"
                  {...register("line2")}
                />
                <div className="grid gap-5 sm:grid-cols-2">
                  <TextField
                    label="City or town"
                    autoComplete="address-level2"
                    error={errors.city?.message}
                    {...register("city")}
                  />
                  <SelectField
                    label="State"
                    autoComplete="address-level1"
                    error={errors.state?.message}
                    {...register("state")}
                  >
                    <option value="">Choose a state</option>
                    {NIGERIAN_STATES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </SelectField>
                </div>
              </div>
            )}
          </section>

          <section className={card}>
            <h2 className={sectionTitle}>Delivery</h2>
            {!state ? (
              <p className="mt-3 text-sm text-muted">
                Choose a state to see the delivery fee.
              </p>
            ) : quote?.deliveryError ? (
              <p className="mt-3 text-sm text-error">{quote.deliveryError}</p>
            ) : quote?.delivery ? (
              <div className="mt-4 flex items-center justify-between rounded-xl border-2 border-navy p-4 text-sm">
                <span>
                  <span className="font-semibold">
                    Standard delivery · {quote.delivery.zone}
                  </span>
                  <br />
                  <span className="text-muted">
                    {quote.delivery.minDays}–{quote.delivery.maxDays} working
                    days
                  </span>
                </span>
                <span className="font-semibold">
                  {formatMoney(quote.deliveryFee ?? 0, quote.currency)}
                </span>
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted">Working out delivery…</p>
            )}
          </section>

          {!displayChargeable && (
            <section className={card}>
              <h2 className={sectionTitle}>Pay in</h2>
              <p className="mt-1 text-sm text-muted">
                Prices in {displayCurrency} are a guide. Choose the currency
                you’ll be charged in.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {(["USD", "NGN"] as const).map((code) => (
                  <label
                    key={code}
                    className={`flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 font-semibold ${payCurrency === code ? "border-navy" : "border-line"}`}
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

        <aside className="mt-6 space-y-4 lg:sticky lg:top-28 lg:mt-0">
          <div className={`${card} hidden lg:block`}>
            {quote ? (
              <Summary quote={quote} approxTotal={approxTotal} />
            ) : (
              <div className="h-60 animate-pulse rounded-xl bg-surface" />
            )}
          </div>

          <div className={card}>
            {quote?.appliedDiscount ? (
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2 font-semibold">
                  <Tag size={16} aria-hidden="true" />{" "}
                  {quote.appliedDiscount.code} applied
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAppliedCode(undefined);
                    setCodeInput("");
                  }}
                  aria-label="Remove discount code"
                  className="grid size-11 place-items-center rounded-full hover:bg-navy/5"
                >
                  <X size={18} />
                </button>
              </div>
            ) : (
              <div>
                <label
                  htmlFor="discount"
                  className="block text-sm font-semibold"
                >
                  Discount code
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    id="discount"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && applyCode(e)}
                    className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-white px-4 uppercase outline-none focus:border-navy"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={applyCode}
                    className="h-12"
                  >
                    Apply
                  </Button>
                </div>
                {appliedCode && quote?.discountError && (
                  <p role="alert" className="mt-2 text-sm text-error">
                    {quote.discountError}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className={`${card} ${pay.isError ? "animate-shake" : ""}`}>
            {pay.isError && (
              <div className="mb-4">
                <FormError message={pay.error.message} />
              </div>
            )}

            {/* Right where they agree: what they're agreeing to */}
            <p className="mb-3 text-xs text-muted">
              By paying, you agree to our{" "}
              <Link to="/terms" className="underline underline-offset-2">
                terms of sale
              </Link>{" "}
              and{" "}
              <Link
                to="/delivery-returns"
                className="underline underline-offset-2"
              >
                delivery &amp; returns policy
              </Link>
              .
            </p>

            <Button
              type="submit"
              disabled={!canPay}
              loading={redirecting}
              className="w-full"
            >
              {!redirecting && <Lock size={18} aria-hidden="true" />}
              {redirecting
                ? "Taking you to payment…"
                : `Pay ${quote ? formatMoney(quote.total, quote.currency) : ""}`}
            </Button>
            {quote && !quote.canCheckout && (
              <p className="mt-3 text-sm text-error">
                Some items in your bag need attention.{" "}
                <Link to="/cart" className="underline">
                  Review bag
                </Link>
              </p>
            )}
            <p className="mt-3 text-center text-xs text-muted">
              Secure payment by Paystack. Portfolio demo, so no real money moves: pay with
              Paystack's test card 4084 0840 8408 4081, any future expiry date, CVV 408.
            </p>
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
            <li
              key={line.variantId}
              className="flex items-center gap-3 text-sm"
            >
              <div className="relative size-16 shrink-0 rounded-xl bg-surface">
                <ProductImage
                  src={line.imageUrl}
                  alt=""
                  className="size-full p-1.5"
                />
                <span className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-navy text-xs font-semibold text-ice">
                  {line.quantity}
                </span>
              </div>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 font-semibold">
                  {line.productName}
                </span>
                {line.variantName && (
                  <span className="text-muted">{line.variantName}</span>
                )}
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
          <dd>{quote.deliveryFee === null ? "—" : money(quote.deliveryFee)}</dd>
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
        {approxTotal && (
          <p className="text-right text-xs text-muted">≈ {approxTotal}</p>
        )}
        <p className="text-xs text-muted">Prices include VAT.</p>
      </dl>
    </div>
  );
}
