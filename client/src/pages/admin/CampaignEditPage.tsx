import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ImagePlus } from "lucide-react";
import { StatusPill } from "@/components/admin/StatusPill";
import {
  useCampaign,
  useCampaignImage,
  useCampaignMeta,
  useSaveCampaign,
} from "@/hooks/useAdminCampaigns";
import { ApiError } from "@/lib/api";
import { fromLocalInput, toLocalInput } from "@/lib/discounts";
import type {
  AdminCampaign,
  CampaignFormMeta,
  CampaignTheme,
} from "@/types/admin";

const card = "rounded-2xl bg-white p-5 shadow-card sm:p-6";
const input =
  "h-11 w-full rounded-xl border border-line bg-white px-3.5 text-base";
const errorText = (err: unknown) =>
  err instanceof ApiError ? err.message : "Something went wrong. Try again.";

const THEMES: { value: CampaignTheme; label: string; swatch: string }[] = [
  { value: "navy", label: "Navy", swatch: "bg-navy" },
  { value: "sky", label: "Sky", swatch: "bg-sky" },
  { value: "lavender", label: "Lavender", swatch: "bg-lavender" },
];

export default function CampaignEditPage() {
  const param = useParams().id;
  const parsed = Number(param);
  const id = param === "new" || !Number.isInteger(parsed) ? null : parsed;
  const campaign = useCampaign(id);
  const meta = useCampaignMeta();
  const invalid = param !== "new" && id === null; // a link like /campaigns/abc

  const back = (
    <Link
      to="/admin/campaigns"
      className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-navy"
    >
      <ArrowLeft size={16} /> Campaigns
    </Link>
  );

  if (invalid)
    return (
      <>
        {back}
        <p className="text-muted">Campaign not found.</p>
      </>
    );
  if (meta.isPending || (id !== null && campaign.isPending))
    return (
      <>
        {back}
        <p className="text-muted">Loading…</p>
      </>
    );
  if (meta.isError || (id !== null && campaign.isError))
    return (
      <>
        {back}
        <p className="text-muted">Campaign not found.</p>
      </>
    );

  return (
    <>
      {back}
      <CampaignForm
        key={campaign.data?.id ?? "new"}
        campaign={campaign.data ?? null}
        meta={meta.data}
      />
      {campaign.data && <BannerImage campaign={campaign.data} />}
    </>
  );
}
function CampaignForm({
  campaign,
  meta,
}: {
  campaign: AdminCampaign | null;
  meta: CampaignFormMeta;
}) {
  const navigate = useNavigate();
  const save = useSaveCampaign(campaign?.id ?? null);

  // New campaigns start now and run a week
  const [form, setForm] = useState(() => ({
    name: campaign?.name ?? "",
    eyebrow: campaign?.eyebrow ?? "",
    headline: campaign?.headline ?? "",
    highlight: campaign?.highlight ?? "",
    subtext: campaign?.subtext ?? "",
    ctaLabel: campaign?.ctaLabel ?? "Shop now",
    ctaUrl: campaign?.ctaUrl ?? "/shop",
    announcement: campaign?.announcement ?? "",
    theme: campaign?.theme ?? ("navy" as CampaignTheme),
    collectionId: campaign?.collectionId ? String(campaign.collectionId) : "",
    discountId: campaign?.discountId ? String(campaign.discountId) : "",
    startsAt: toLocalInput(campaign?.startsAt ?? new Date().toISOString()),
    endsAt: toLocalInput(
      campaign?.endsAt ?? new Date(Date.now() + 7 * 86_400_000).toISOString(),
    ),
    isActive: campaign?.isActive ?? true,
  }));
  const set = (changes: Partial<typeof form>) =>
    setForm((f) => ({ ...f, ...changes }));

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate(
      {
        ...form,
        collectionId: form.collectionId ? Number(form.collectionId) : null,
        discountId: form.discountId ? Number(form.discountId) : null,
        startsAt: fromLocalInput(form.startsAt)!,
        endsAt: fromLocalInput(form.endsAt)!,
      },
      {
        onSuccess: (saved) =>
          !campaign &&
          navigate(`/admin/campaigns/${saved.id}`, { replace: true }),
      },
    );
  };

  const field = (
    id: string,
    label: string,
    hint: string | null,
    control: React.ReactNode,
  ) => (
    <div className="grid gap-1">
      <label className="text-sm font-semibold" htmlFor={id}>
        {label}
        {hint && <span className="font-normal text-muted"> ({hint})</span>}
      </label>
      {control}
    </div>
  );

  return (
    <>
      <header className="mb-6 flex flex-wrap items-center gap-4">
        <h1 className="min-w-0 flex-1 font-display text-[36px] leading-none uppercase sm:text-[48px]">
          {campaign?.name || "New campaign"}
        </h1>
        {campaign && <StatusPill status={campaign.state} />}
      </header>

      <form onSubmit={onSubmit} className="grid gap-6">
        <section className={`${card} grid gap-4 sm:grid-cols-2`}>
          <h2 className="font-semibold sm:col-span-2">The banner</h2>
          {field(
            "c-name",
            "Campaign name",
            "staff only",
            <input
              id="c-name"
              required
              value={form.name}
              onChange={(e) => set({ name: e.target.value })}
              placeholder="Black Friday 2026"
              className={input}
            />,
          )}
          {field(
            "c-eyebrow",
            "Small line above the headline",
            "optional",
            <input
              id="c-eyebrow"
              maxLength={60}
              value={form.eyebrow}
              onChange={(e) => set({ eyebrow: e.target.value })}
              placeholder="This weekend only"
              className={input}
            />,
          )}
          <div className="sm:col-span-2">
            {field(
              "c-headline",
              "Headline",
              null,
              <input
                id="c-headline"
                required
                maxLength={120}
                value={form.headline}
                onChange={(e) => set({ headline: e.target.value })}
                placeholder="Black Friday: up to 40% off"
                className={input}
              />,
            )}
          </div>
          {field(
            "c-highlight",
            "Words to highlight",
            "copied exactly from the headline",
            <input
              id="c-highlight"
              maxLength={60}
              value={form.highlight}
              onChange={(e) => set({ highlight: e.target.value })}
              placeholder="up to 40% off"
              className={input}
            />,
          )}
          {field(
            "c-subtext",
            "Short line under it",
            "optional",
            <input
              id="c-subtext"
              maxLength={200}
              value={form.subtext}
              onChange={(e) => set({ subtext: e.target.value })}
              className={input}
            />,
          )}
          {field(
            "c-cta",
            "Button text",
            null,
            <input
              id="c-cta"
              required
              maxLength={30}
              value={form.ctaLabel}
              onChange={(e) => set({ ctaLabel: e.target.value })}
              className={input}
            />,
          )}
          {field(
            "c-url",
            "Button goes to",
            "a page on this site",
            <input
              id="c-url"
              required
              value={form.ctaUrl}
              onChange={(e) => set({ ctaUrl: e.target.value })}
              placeholder="/collections/black-friday-picks"
              className={`${input} font-mono`}
            />,
          )}

          <fieldset className="sm:col-span-2">
            <legend className="mb-2 text-sm font-semibold">Colour</legend>
            <div className="flex flex-wrap gap-2">
              {THEMES.map((t) => (
                <label
                  key={t.value}
                  className={`flex h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-semibold ${form.theme === t.value ? "border-navy ring-2 ring-navy" : "border-line"}`}
                >
                  <input
                    type="radio"
                    name="c-theme"
                    className="sr-only"
                    checked={form.theme === t.value}
                    onChange={() => set({ theme: t.value })}
                  />
                  <span
                    className={`size-5 rounded-full border border-line ${t.swatch}`}
                  />{" "}
                  {t.label}
                </label>
              ))}
            </div>
          </fieldset>
        </section>

        <section className={`${card} grid gap-4 sm:grid-cols-2`}>
          <h2 className="font-semibold sm:col-span-2">What it promotes</h2>
          {field(
            "c-collection",
            "Products",
            "from a collection",
            <select
              id="c-collection"
              value={form.collectionId}
              onChange={(e) => set({ collectionId: e.target.value })}
              className={input}
            >
              <option value="">Today's deals (automatic)</option>
              {meta.collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.productCount}){!c.isActive && " (switched off)"}
                </option>
              ))}
            </select>,
          )}
          {field(
            "c-discount",
            "Discount code to show",
            "optional",
            <select
              id="c-discount"
              value={form.discountId}
              onChange={(e) => set({ discountId: e.target.value })}
              className={input}
            >
              <option value="">None</option>
              {meta.discounts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code}
                  {!d.isActive && " (switched off)"}
                </option>
              ))}
            </select>,
          )}
          <div className="sm:col-span-2">
            {field(
              "c-bar",
              "Message for the top bar",
              "optional, shows on every page",
              <input
                id="c-bar"
                maxLength={120}
                value={form.announcement}
                onChange={(e) => set({ announcement: e.target.value })}
                placeholder="Black Friday is on: up to 40% off"
                className={input}
              />,
            )}
            <p className="mt-1 text-xs text-muted">
              The discount code is added to the bar automatically. A code only
              shows while it actually works.
            </p>
          </div>
        </section>

        <section className={`${card} grid gap-4 sm:grid-cols-2`}>
          <h2 className="font-semibold sm:col-span-2">When</h2>
          {field(
            "c-start",
            "Starts",
            null,
            <input
              id="c-start"
              type="datetime-local"
              required
              value={form.startsAt}
              onChange={(e) => set({ startsAt: e.target.value })}
              className={input}
            />,
          )}
          {field(
            "c-end",
            "Ends",
            "the countdown runs to this",
            <input
              id="c-end"
              type="datetime-local"
              required
              value={form.endsAt}
              onChange={(e) => set({ endsAt: e.target.value })}
              className={input}
            />,
          )}
          <label className="flex items-center gap-2 text-sm font-semibold sm:col-span-2">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => set({ isActive: e.target.checked })}
              className="size-4"
            />
            Switched on
          </label>
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={save.isPending}
            className="h-12 rounded-full bg-sky px-6 font-semibold disabled:opacity-60"
          >
            {save.isPending ? "Saving…" : campaign ? "Save" : "Create campaign"}
          </button>
          {campaign?.state === "live" && (
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="text-sm font-semibold underline"
            >
              See it on the homepage
            </a>
          )}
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
            {errorText(save.error)}
          </p>
        )}
      </form>
    </>
  );
}

// Optional: replaces the product spotlight on the banner
function BannerImage({ campaign }: { campaign: AdminCampaign }) {
  const { upload, remove } = useCampaignImage(campaign.id);
  const busy = upload.isPending || remove.isPending;
  const error = upload.error ?? remove.error;

  return (
    <section className={`${card} mt-6`}>
      <h2 className="font-semibold">Banner image</h2>
      <p className="mt-1 text-sm text-muted">
        Optional. Without one, the banner shows the campaign's top product.
      </p>
      {campaign.imageUrl && (
        <img
          src={campaign.imageUrl}
          alt=""
          className="mt-4 max-h-64 rounded-2xl object-cover"
        />
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <label
          className={`flex h-10 cursor-pointer items-center gap-2 rounded-full border border-line px-4 text-sm font-semibold hover:border-navy ${busy ? "pointer-events-none opacity-60" : ""}`}
        >
          <ImagePlus size={16} />{" "}
          {upload.isPending
            ? "Uploading…"
            : campaign.imageUrl
              ? "Replace image"
              : "Add image"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) upload.mutate(file);
              e.target.value = "";
            }}
          />
        </label>
        {campaign.imageUrl && (
          <button
            type="button"
            disabled={busy}
            onClick={() => remove.mutate()}
            className="h-10 rounded-full px-4 text-sm font-semibold text-[#9b1c1c] hover:bg-[#ffe8e8]"
          >
            Remove image
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm font-semibold text-[#9b1c1c]">
          {errorText(error)}
        </p>
      )}
    </section>
  );
}
