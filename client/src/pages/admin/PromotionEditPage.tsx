import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { StatusPill } from "@/components/admin/StatusPill";
import { useDiscount, useSaveDiscount } from "@/hooks/useAdminDiscounts";
import { ApiError } from "@/lib/api";
import {
  describeDiscount,
  fromLocalInput,
  toLocalInput,
} from "@/lib/discounts";
import { formatMoney } from "@/lib/money";
import type { DiscountDetail } from "@/types/admin";

const card = "rounded-2xl bg-white p-5 shadow-card sm:p-6";
const input =
  "h-11 w-full rounded-xl border border-line bg-white px-3.5 text-base";

export default function PromotionEditPage() {
  const param = useParams().id;
  const parsed = Number(param);
  const id = param === "new" || !Number.isInteger(parsed) ? null : parsed;
  const discount = useDiscount(id);
  const invalid = param !== "new" && id === null; // a link like /promotions/abc

  const back = (
    <Link
      to="/admin/promotions"
      className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-navy"
    >
      <ArrowLeft size={16} /> Promotions
    </Link>
  );

  if (invalid)
    return (
      <>
        {back}
        <p className="text-muted">Discount code not found.</p>
      </>
    );
  if (id !== null && discount.isPending)
    return (
      <>
        {back}
        <p className="text-muted">Loading…</p>
      </>
    );
  if (id !== null && discount.isError)
    return (
      <>
        {back}
        <p className="text-muted">Discount code not found.</p>
      </>
    );

  return (
    <>
      {back}
      <DiscountForm
        key={discount.data?.id ?? "new"}
        discount={discount.data ?? null}
      />
    </>
  );
}

function DiscountForm({ discount }: { discount: DiscountDetail | null }) {
  const navigate = useNavigate();
  const save = useSaveDiscount(discount?.id ?? null);
  const used = (discount?.usedCount ?? 0) > 0;

  // Money is typed in naira; percentages as whole numbers
  const [form, setForm] = useState({
    code: discount?.code ?? "",
    type: discount?.type ?? ("percentage" as "percentage" | "fixed"),
    value: discount
      ? String(
          discount.type === "fixed" ? discount.value / 100 : discount.value,
        )
      : "",
    minSubtotal:
      discount && discount.minSubtotalKobo > 0
        ? String(discount.minSubtotalKobo / 100)
        : "",
    usageLimit: discount?.usageLimit ? String(discount.usageLimit) : "",
    perCustomerLimit: discount?.perCustomerLimit
      ? String(discount.perCustomerLimit)
      : "",
    startsAt: toLocalInput(discount?.startsAt ?? null),
    endsAt: toLocalInput(discount?.endsAt ?? null),
    isActive: discount?.isActive ?? true,
  });
  const set = (changes: Partial<typeof form>) =>
    setForm((f) => ({ ...f, ...changes }));
  const optionalInt = (v: string) => (v.trim() ? Math.round(Number(v)) : null);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const value = Number(form.value);
    save.mutate(
      {
        code: form.code.trim().toUpperCase(),
        type: form.type,
        value:
          form.type === "fixed" ? Math.round(value * 100) : Math.round(value),
        minSubtotalKobo: form.minSubtotal.trim()
          ? Math.round(Number(form.minSubtotal) * 100)
          : 0,
        usageLimit: optionalInt(form.usageLimit),
        perCustomerLimit: optionalInt(form.perCustomerLimit),
        startsAt: fromLocalInput(form.startsAt),
        endsAt: fromLocalInput(form.endsAt),
        isActive: form.isActive,
      },
      {
        onSuccess: (saved) =>
          !discount &&
          navigate(`/admin/promotions/${saved.id}`, { replace: true }),
      },
    );
  };

  return (
    <>
      <header className="mb-6 flex flex-wrap items-center gap-4">
        <h1 className="min-w-0 flex-1 font-mono text-[32px] font-semibold sm:text-[40px]">
          {discount?.code ?? "New code"}
        </h1>
        {discount && <StatusPill status={discount.state} />}
      </header>

      <form onSubmit={onSubmit} className={`${card} grid gap-5`}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1">
            <label className="text-sm font-semibold" htmlFor="d-code">
              Code
            </label>
            <input
              id="d-code"
              required
              disabled={used}
              value={form.code}
              onChange={(e) => set({ code: e.target.value.toUpperCase() })}
              placeholder="GOBIG10"
              className={`${input} font-mono uppercase`}
            />
            {used && (
              <p className="text-xs text-muted">
                Locked: this code has been used.
              </p>
            )}
          </div>

          <fieldset disabled={used} className="grid gap-1">
            <legend className="mb-1 text-sm font-semibold">Type</legend>
            <div className="flex gap-2">
              {(["percentage", "fixed"] as const).map((t) => (
                <label
                  key={t}
                  className={`flex h-11 flex-1 cursor-pointer items-center justify-center rounded-xl border text-sm font-semibold ${form.type === t ? "border-navy bg-navy text-ice" : "border-line"}`}
                >
                  <input
                    type="radio"
                    name="d-type"
                    className="sr-only"
                    checked={form.type === t}
                    onChange={() => set({ type: t })}
                  />
                  {t === "percentage" ? "Percent off" : "Naira off"}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-1">
            <label className="text-sm font-semibold" htmlFor="d-value">
              {form.type === "percentage" ? "Percent off" : "Naira off (₦)"}
            </label>
            <input
              id="d-value"
              required
              inputMode="decimal"
              value={form.value}
              onChange={(e) => set({ value: e.target.value })}
              className={`${input} font-mono`}
            />
          </div>
          <div className="grid gap-1">
            <label className="text-sm font-semibold" htmlFor="d-min">
              Minimum order (₦){" "}
              <span className="font-normal text-muted">(optional)</span>
            </label>
            <input
              id="d-min"
              inputMode="decimal"
              value={form.minSubtotal}
              onChange={(e) => set({ minSubtotal: e.target.value })}
              className={`${input} font-mono`}
            />
          </div>

          <div className="grid gap-1">
            <label className="text-sm font-semibold" htmlFor="d-limit">
              Total uses{" "}
              <span className="font-normal text-muted">
                (empty = unlimited)
              </span>
            </label>
            <input
              id="d-limit"
              type="number"
              min={1}
              value={form.usageLimit}
              onChange={(e) => set({ usageLimit: e.target.value })}
              className={`${input} font-mono`}
            />
          </div>
          <div className="grid gap-1">
            <label className="text-sm font-semibold" htmlFor="d-per">
              Uses per customer{" "}
              <span className="font-normal text-muted">
                (empty = unlimited)
              </span>
            </label>
            <input
              id="d-per"
              type="number"
              min={1}
              value={form.perCustomerLimit}
              onChange={(e) => set({ perCustomerLimit: e.target.value })}
              className={`${input} font-mono`}
            />
          </div>

          <div className="grid gap-1">
            <label className="text-sm font-semibold" htmlFor="d-start">
              Starts{" "}
              <span className="font-normal text-muted">(empty = now)</span>
            </label>
            <input
              id="d-start"
              type="datetime-local"
              value={form.startsAt}
              onChange={(e) => set({ startsAt: e.target.value })}
              className={input}
            />
          </div>
          <div className="grid gap-1">
            <label className="text-sm font-semibold" htmlFor="d-end">
              Ends{" "}
              <span className="font-normal text-muted">(empty = no end)</span>
            </label>
            <input
              id="d-end"
              type="datetime-local"
              value={form.endsAt}
              onChange={(e) => set({ endsAt: e.target.value })}
              className={input}
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={(e) => set({ isActive: e.target.checked })}
            className="size-4"
          />
          Switched on
        </label>

        {/* A plain-English preview, so a typo like 100% instead of 10% is easy to catch */}
        {form.value && (
          <p className="rounded-xl bg-[#f4f8fc] p-3 text-sm">
            Customers get{" "}
            <strong>
              {describeDiscount({
                type: form.type,
                value:
                  form.type === "fixed"
                    ? Number(form.value) * 100
                    : Number(form.value),
                minSubtotalKobo: Number(form.minSubtotal || 0) * 100,
              })}
            </strong>
            .
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={save.isPending}
            className="h-12 rounded-full bg-sky px-6 font-semibold disabled:opacity-60"
          >
            {save.isPending ? "Saving…" : discount ? "Save" : "Create code"}
          </button>
          {save.isSuccess && (
            <span
              role="status"
              className="text-sm font-semibold text-[#17663a]"
            >
              Saved.
            </span>
          )}
        </div>
        {save.isError && (
          <p role="alert" className="text-sm font-semibold text-[#9b1c1c]">
            {save.error instanceof ApiError
              ? save.error.message
              : "Something went wrong. Try again."}
          </p>
        )}
      </form>

      {discount && (
        <section className={`${card} mt-6`}>
          <h2 className="font-semibold">
            Used on {discount.usedCount}{" "}
            {discount.usedCount === 1 ? "order" : "orders"}
          </h2>
          {discount.redemptions.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Not used yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {discount.redemptions.map((r) => (
                <li
                  key={r.reference}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 text-sm"
                >
                  <Link
                    to={`/admin/orders/${r.reference}`}
                    className="w-40 font-mono font-medium hover:underline"
                  >
                    {r.reference}
                  </Link>
                  <span className="min-w-0 flex-1 truncate text-muted">
                    {r.email}
                  </span>
                  <span className="font-mono text-[#17663a]">
                    −{formatMoney(r.discountKobo, "NGN")}
                  </span>
                  <span className="font-mono">
                    {formatMoney(r.totalKobo, "NGN")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
