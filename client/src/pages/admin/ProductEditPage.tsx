import { useMemo, useState, type FormEvent, } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, ChevronLeft, ChevronRight, ExternalLink, ImagePlus, Plus, Trash2 } from 'lucide-react';
import { useAdminProduct, useDeleteProduct, useImageActions, useProductFormMeta, useProductImages, useSaveProduct, useSetProductStatus } from '@/hooks/useAdminProducts';
import { imageSrc } from '@/lib/adminImage';
import { StatusPill } from "@/components/admin/StatusPill";
import { useCan } from "@/hooks/useAdmin";
import { ApiError } from "@/lib/api";
import { uuid } from "@/lib/uuid";
import type {
  AdminProduct,
  ProductFormMeta,
  ProductPayload,
  ProductStatus,
} from "@/types/admin";


const card = "rounded-2xl bg-white p-5 shadow-card sm:p-6";
const input =
  "h-11 w-full rounded-xl border border-line bg-white px-3.5 text-base";
const label = "text-sm font-semibold";

// Prices are typed in naira and stored in kobo
const toNaira = (kobo: number | null) =>
  kobo === null ? "" : String(kobo / 100);
const toKobo = (naira: string) => {
  const n = Number(naira.replace(/,/g, "").trim());
  return naira.trim() === "" || !Number.isFinite(n) || n < 0
    ? NaN
    : Math.round(n * 100);
};

export default function ProductEditPage() {
  const id = Number(useParams().id);
  const product = useAdminProduct(id);
  const meta = useProductFormMeta();
  const save = useSaveProduct(id);
  const can = useCan();

  const back = (
    <Link
      to="/admin/products"
      className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-navy"
    >
      <ArrowLeft size={16} /> Products
    </Link>
  );

  if (product.isPending || meta.isPending)
    return (
      <>
        {back}
        <p className="text-muted">Loading…</p>
      </>
    );
  if (product.isError || meta.isError)
    return (
      <>
        {back}
        <p className="text-muted">Product not found.</p>
      </>
    );

  // key: when a save comes back, the form starts fresh from what the server actually stored
  return (
    <>
      {back}
      <ProductForm
        key={product.data.updatedAt}
        product={product.data}
        meta={meta.data}
        save={save}
        canEdit={can("products.write")}
      />
    </>
  );
}

type VariantDraft = {
  key: string;
  id?: number;
  sku: string;
  name: string;
  price: string;
  wasPrice: string;
  isDefault: boolean;
  isActive: boolean;
  stock: number;
  options: Record<number, string>;
};

function ProductForm({
  product,
  meta,
  save,
  canEdit,
}: {
  product: AdminProduct;
  meta: ProductFormMeta;
  save: ReturnType<typeof useSaveProduct>;
  canEdit: boolean;
}) {
  const [details, setDetails] = useState({
    name: product.name,
    slug: product.slug,
    description: product.description,
    categoryId: String(product.categoryId),
    subcategoryId: product.subcategoryId ? String(product.subcategoryId) : "",
    brandId: product.brandId ? String(product.brandId) : "",
    status: product.status,
  });
  const set = (changes: Partial<typeof details>) =>
    setDetails((d) => ({ ...d, ...changes }));

  // Specs are edited as text: multi-value ones as "a, b, c"
  const [specValues, setSpecValues] = useState<Record<number, string>>(
    Object.fromEntries(
      product.specs.map((s) => [s.attributeId, s.values.join(", ")]),
    ),
  );

  const [variants, setVariants] = useState<VariantDraft[]>(
    product.variants.map((v) => ({
      key: String(v.id),
      id: v.id,
      sku: v.sku,
      name: v.name,
      price: toNaira(v.priceKobo),
      wasPrice: toNaira(v.compareAtPriceKobo),
      isDefault: v.isDefault,
      isActive: v.isActive,
      stock: v.stock,
      options: Object.fromEntries(
        v.options.map((o) => [o.optionTypeId, o.value]),
      ),
    })),
  );
  const editVariant = (key: string, changes: Partial<VariantDraft>) =>
    setVariants((list) =>
      list.map((v) => (v.key === key ? { ...v, ...changes } : v)),
    );

  // Which option columns to show: any the variants already use, plus any added here
  const [optionIds, setOptionIds] = useState<number[]>(() => [
    ...new Set(
      product.variants.flatMap((v) => v.options.map((o) => o.optionTypeId)),
    ),
  ]);

  const [problem, setProblem] = useState<string | null>(null);

  const categoryId = Number(details.categoryId);
  const subcategories = meta.subcategories.filter(
    (s) => s.categoryId === categoryId,
  );

  // The category's specs, plus any the product already has (so imported values never vanish)
  const attributes = useMemo(() => {
    const list = meta.categoryAttributes.filter(
      (a) => a.categoryId === categoryId,
    );
    const seen = new Set(list.map((a) => a.id));
    for (const s of product.specs) {
      if (!seen.has(s.attributeId))
        list.push({
          categoryId,
          id: s.attributeId,
          name: s.name,
          valueType: s.valueType,
          unit: s.unit,
          multi: s.multi,
        });
    }
    return list;
  }, [meta.categoryAttributes, categoryId, product.specs]);

  const isImported = product.source === "icecat" || product.source === "rawg";

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setProblem(null);

    const badPrice = variants.find(
      (v) =>
        Number.isNaN(toKobo(v.price)) ||
        (v.wasPrice.trim() !== "" && Number.isNaN(toKobo(v.wasPrice))),
    );
    if (badPrice)
      return setProblem(
        `Check the prices on "${badPrice.name || "a variant"}".`,
      );

    const payload: ProductPayload = {
      name: details.name.trim(),
      slug: details.slug.trim(),
      description: details.description,
      categoryId,
      subcategoryId: details.subcategoryId
        ? Number(details.subcategoryId)
        : null,
      brandId: details.brandId ? Number(details.brandId) : null,
      status: details.status,
      specs: attributes.map((a) => {
        const raw = (specValues[a.id] ?? "").trim();
        const values =
          a.multi && a.valueType === "text"
            ? raw
                .split(",")
                .map((v) => v.trim())
                .filter(Boolean)
            : raw
              ? [raw]
              : [];
        return { attributeId: a.id, values };
      }),
      variants: variants.map((v) => ({
        id: v.id,
        sku: v.sku.trim(),
        name: v.name.trim(),
        priceKobo: toKobo(v.price),
        compareAtPriceKobo: v.wasPrice.trim() ? toKobo(v.wasPrice) : null,
        isDefault: v.isDefault,
        isActive: v.isActive,
        options: optionIds
          .filter((id) => v.options[id]?.trim())
          .map((id) => ({ optionTypeId: id, value: v.options[id].trim() })),
      })),
    };
    save.mutate(payload);
  };

  const unusedOptions = meta.optionTypes.filter(
    (o) => !optionIds.includes(o.id),
  );

  return (
    <form onSubmit={onSubmit}>
      {/* Header with the Save button, which stays in view while scrolling */}
      <div className="sticky top-16 z-20 -mx-4 mb-6 flex flex-wrap items-center gap-3 bg-[#f4f8fc]/95 px-4 py-3 backdrop-blur sm:-mx-8 sm:px-8 lg:top-0">
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-[32px] leading-none uppercase sm:text-[40px]">
            {product.name}
          </h1>
        </div>
        <StatusPill status={product.status} />
        {product.status === "published" && (
          <a
            href={`/p/${product.slug}`}
            target="_blank"
            rel="noreferrer"
            className="flex h-11 items-center gap-1.5 rounded-full border border-line bg-white px-4 text-sm font-semibold"
          >
            View <ExternalLink size={14} />
          </a>
        )}
        {canEdit && (
          <button
            type="submit"
            disabled={save.isPending}
            className="h-11 rounded-full bg-sky px-6 font-semibold disabled:opacity-60"
          >
            {save.isPending ? "Saving…" : "Save"}
          </button>
        )}
        {(problem || save.isError) && (
          <p
            role="alert"
            className="w-full text-sm font-semibold text-[#9b1c1c]"
          >
            {problem ??
              (save.error instanceof ApiError
                ? save.error.message
                : "Something went wrong. Try again.")}
          </p>
        )}
        {save.isSuccess && !problem && (
          <p
            role="status"
            className="w-full text-sm font-semibold text-[#17663a]"
          >
            Saved.
          </p>
        )}
      </div>

      {isImported && (
        <p className="mb-6 rounded-2xl bg-[#e3efff] p-4 text-sm text-[#1d4ed8]">
          Imported from {product.source === "icecat" ? "Icecat" : "RAWG"}.{" "}
          {product.editedInAdmin
            ? "It has been edited here, so the importer leaves it alone."
            : "Once you save, re-running the import won't overwrite your changes."}
        </p>
      )}

      {/* Read-only roles see everything, but can't change it */}
      <fieldset disabled={!canEdit} className="grid gap-6">
        <section className={card}>
          <h2 className="font-semibold">Details</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1 sm:col-span-2">
              <label className={label} htmlFor="pe-name">
                Name
              </label>
              <input
                id="pe-name"
                required
                minLength={2}
                value={details.name}
                onChange={(e) => set({ name: e.target.value })}
                className={input}
              />
            </div>
            <div className="grid gap-1 sm:col-span-2">
              <label className={label} htmlFor="pe-slug">
                Web address
              </label>
              <div className="flex gap-2">
                <span className="hidden h-11 items-center text-sm text-muted sm:flex">
                  /p/
                </span>
                <input
                  id="pe-slug"
                  required
                  value={details.slug}
                  onChange={(e) => set({ slug: e.target.value })}
                  className={`${input} font-mono`}
                />
              </div>
              <p className="text-xs text-muted">
                Changing this breaks old links to the product, so only do it
                before it's published.
              </p>
            </div>
            <div className="grid gap-1">
              <label className={label} htmlFor="pe-category">
                Category
              </label>
              <select
                id="pe-category"
                value={details.categoryId}
                onChange={(e) =>
                  set({ categoryId: e.target.value, subcategoryId: "" })
                }
                className={input}
              >
                {meta.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-1">
              <label className={label} htmlFor="pe-sub">
                Subcategory
              </label>
              <select
                id="pe-sub"
                value={details.subcategoryId}
                onChange={(e) => set({ subcategoryId: e.target.value })}
                className={input}
                disabled={!subcategories.length}
              >
                <option value="">None</option>
                {subcategories.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-1">
              <label className={label} htmlFor="pe-brand">
                Brand
              </label>
              <select
                id="pe-brand"
                value={details.brandId}
                onChange={(e) => set({ brandId: e.target.value })}
                className={input}
              >
                <option value="">No brand (games)</option>
                {meta.brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-1">
              <label className={label} htmlFor="pe-status">
                Status
              </label>
              <select
                id="pe-status"
                value={details.status}
                onChange={(e) =>
                  set({ status: e.target.value as ProductStatus })
                }
                className={input}
              >
                <option value="draft">Draft: hidden from the store</option>
                <option value="published">Published: on sale</option>
                <option value="archived">
                  Archived: retired, kept for old orders
                </option>
              </select>
            </div>
            <div className="grid gap-1 sm:col-span-2">
              <label className={label} htmlFor="pe-desc">
                Description
              </label>
              <textarea
                id="pe-desc"
                rows={7}
                value={details.description}
                onChange={(e) => set({ description: e.target.value })}
                className="rounded-xl border border-line px-3.5 py-3 text-base"
              />
              <p className="text-xs text-muted">
                Line breaks show on the product page as typed.
              </p>
            </div>
          </div>
        </section>

        {/* Specs: what the filters and the spec table on the product page use */}
        <section className={card}>
          <h2 className="font-semibold">Specs</h2>
          {attributes.length === 0 ? (
            <p className="mt-3 text-sm text-muted">
              This category has no specs set up.
            </p>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {attributes.map((a) => (
                <div key={a.id} className="grid gap-1">
                  <label className={label} htmlFor={`spec-${a.id}`}>
                    {a.name}
                    {a.unit && (
                      <span className="font-normal text-muted">
                        {" "}
                        ({a.unit})
                      </span>
                    )}
                  </label>
                  {a.valueType === "boolean" ? (
                    <select
                      id={`spec-${a.id}`}
                      value={specValues[a.id] ?? ""}
                      onChange={(e) =>
                        setSpecValues((s) => ({ ...s, [a.id]: e.target.value }))
                      }
                      className={input}
                    >
                      <option value="">Not set</option>
                      <option value="true">Yes</option>
                      <option value="false">No</option>
                    </select>
                  ) : (
                    <input
                      id={`spec-${a.id}`}
                      inputMode={
                        a.valueType === "number" ? "decimal" : undefined
                      }
                      placeholder={
                        a.multi && a.valueType === "text"
                          ? "Separate values with commas"
                          : ""
                      }
                      value={specValues[a.id] ?? ""}
                      onChange={(e) =>
                        setSpecValues((s) => ({ ...s, [a.id]: e.target.value }))
                      }
                      className={input}
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Variants */}
        <section className={card}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold">Variants</h2>
            {unusedOptions.length > 0 && (
              <label className="flex items-center gap-2 text-sm">
                <span className="text-muted">Add an option</span>
                <select
                  value=""
                  onChange={(e) =>
                    e.target.value &&
                    setOptionIds((ids) => [...ids, Number(e.target.value)])
                  }
                  className="h-10 rounded-full border border-line bg-white px-3 font-semibold"
                >
                  <option value="">Choose…</option>
                  {unusedOptions.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <p className="mt-1 text-sm text-muted">
            Prices are in naira. A "was" price shows the item as on sale. Stock
            is changed on the Inventory page.
          </p>

          <ul className="mt-4 grid gap-3">
            {variants.map((v) => (
              <li
                key={v.key}
                className={`rounded-2xl border p-4 ${v.isActive ? "border-line" : "border-dashed border-line bg-[#f4f8fc] opacity-75"}`}
              >
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <Field id={`v-name-${v.key}`} text="Name">
                    <input
                      id={`v-name-${v.key}`}
                      required
                      value={v.name}
                      onChange={(e) =>
                        editVariant(v.key, { name: e.target.value })
                      }
                      className={input}
                    />
                  </Field>
                  <Field id={`v-sku-${v.key}`} text="SKU">
                    <input
                      id={`v-sku-${v.key}`}
                      required
                      minLength={2}
                      value={v.sku}
                      onChange={(e) =>
                        editVariant(v.key, { sku: e.target.value })
                      }
                      className={`${input} font-mono`}
                    />
                  </Field>
                  <Field id={`v-price-${v.key}`} text="Price (₦)">
                    <input
                      id={`v-price-${v.key}`}
                      required
                      inputMode="decimal"
                      value={v.price}
                      onChange={(e) =>
                        editVariant(v.key, { price: e.target.value })
                      }
                      className={`${input} font-mono`}
                    />
                  </Field>
                  <Field id={`v-was-${v.key}`} text="Was (₦, optional)">
                    <input
                      id={`v-was-${v.key}`}
                      inputMode="decimal"
                      value={v.wasPrice}
                      onChange={(e) =>
                        editVariant(v.key, { wasPrice: e.target.value })
                      }
                      className={`${input} font-mono`}
                    />
                  </Field>
                  {optionIds.map((optionId) => (
                    <Field
                      key={optionId}
                      id={`v-opt-${v.key}-${optionId}`}
                      text={
                        meta.optionTypes.find((o) => o.id === optionId)?.name ??
                        "Option"
                      }
                    >
                      <input
                        id={`v-opt-${v.key}-${optionId}`}
                        value={v.options[optionId] ?? ""}
                        onChange={(e) =>
                          editVariant(v.key, {
                            options: {
                              ...v.options,
                              [optionId]: e.target.value,
                            },
                          })
                        }
                        className={input}
                      />
                    </Field>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                  <label className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="default-variant"
                      checked={v.isDefault}
                      onChange={() =>
                        setVariants((list) =>
                          list.map((x) => ({
                            ...x,
                            isDefault: x.key === v.key,
                          })),
                        )
                      }
                      className="size-4"
                    />
                    Default
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={v.isActive}
                      onChange={(e) =>
                        editVariant(v.key, { isActive: e.target.checked })
                      }
                      className="size-4"
                    />
                    On sale
                  </label>
                  <span className="text-muted">
                    {v.id ? `${v.stock} in stock` : "New: starts at 0 stock"}
                  </span>
                </div>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() =>
              setVariants((list) => [
                ...list,
                {
                  key: uuid(),
                  sku: "",
                  name: "",
                  price: "",
                  wasPrice: "",
                  isDefault: false,
                  isActive: true,
                  stock: 0,
                  options: {},
                },
              ])
            }
            className="mt-3 flex h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-semibold hover:border-navy"
          >
            <Plus size={16} /> Add variant
          </button>
        </section>

        <ImagesSection productId={product.id} />
      </fieldset>
      {canEdit && (
        <div className="mt-6">
          <RetireProduct product={product} />
        </div>
      )}
    </form>
  );
}

function Field({
  id,
  text,
  children,
}: {
  id: string;
  text: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1">
      <label className="text-xs font-semibold text-muted" htmlFor={id}>
        {text}
      </label>
      {children}
    </div>
  );
}

// Taking a product off the store. Archive is the normal way; delete is only for never-sold mistakes.
function RetireProduct({ product }: { product: AdminProduct }) {
  const setStatus = useSetProductStatus(product.id);
  const remove = useDeleteProduct(product.id);
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const archived = product.status === 'archived';
  const error = setStatus.error ?? remove.error;

  return (
    <section className="rounded-2xl bg-white p-5 shadow-card sm:p-6">
      <h2 className="font-semibold">{archived ? 'Archived' : 'Take off the store'}</h2>

      {/* Archive / restore */}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <p className="min-w-60 flex-1 text-sm text-muted">
          {archived
            ? 'Hidden from the store. Restore it as a draft to work on it again.'
            : 'Archiving hides it from the store but keeps it, its stock history and old orders intact.'}
        </p>
        <button
          type="button"
          disabled={setStatus.isPending}
          onClick={() => setStatus.mutate(archived ? 'draft' : 'archived')}
          className="h-10 rounded-full border border-line px-4 text-sm font-semibold hover:border-navy disabled:opacity-60"
        >
          {setStatus.isPending ? 'Saving…' : archived ? 'Restore as draft' : 'Archive'}
        </button>
      </div>

      {/* Delete: only works for products that never sold */}
      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-5">
        <p className="min-w-60 flex-1 text-sm text-muted">Delete only works for products that have never sold, like a draft made by mistake.</p>
        {confirmDelete ? (
          <span className="flex items-center gap-2">
            <button type="button" disabled={remove.isPending} onClick={() => remove.mutate(undefined, { onSuccess: () => navigate('/admin/products', { replace: true }) })} className="h-10 rounded-full bg-[#9b1c1c] px-4 text-sm font-semibold text-white disabled:opacity-60">
              {remove.isPending ? 'Deleting…' : 'Delete for good'}
            </button>
            <button type="button" onClick={() => setConfirmDelete(false)} className="h-10 rounded-full border border-line px-4 text-sm font-semibold">Keep it</button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirmDelete(true)} className="h-10 rounded-full px-4 text-sm font-semibold text-[#9b1c1c] hover:bg-[#ffe8e8]">
            Delete…
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm font-semibold text-[#9b1c1c]">
          {error instanceof ApiError ? error.message : 'Something went wrong. Try again.'}
        </p>
      )}
    </section>
  );
}
// Images save straight away: they're separate from the Save button above
function ImagesSection({ productId }: { productId: number }) {
  const images = useProductImages(productId);
  const { upload, reorder, alt, remove } = useImageActions(productId);
  const [confirmRemove, setConfirmRemove] = useState<number | null>(null);
  const list = images.data ?? [];
  const busy = upload.isPending || reorder.isPending || remove.isPending;
  const error = upload.error ?? reorder.error ?? alt.error ?? remove.error;

  const move = (from: number, to: number) => {
    const ids = list.map((img) => img.id);
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved);
    reorder.mutate(ids);
  };

  const onFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;
    const form = new FormData();
    for (const file of files) form.append('images', file);
    upload.mutate(form);
    e.target.value = ''; // so picking the same file again still triggers a change
  };

  const iconButton = 'grid size-8 place-items-center rounded-full hover:bg-[#f4f8fc] disabled:opacity-30';

  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">Images <span className="font-normal text-muted">({list.length}/12)</span></h2>
        {list.length < 12 && (
          <label className={`flex h-10 cursor-pointer items-center gap-2 rounded-full border border-line px-4 text-sm font-semibold hover:border-navy ${busy ? 'pointer-events-none opacity-60' : ''}`}>
            <ImagePlus size={16} /> {upload.isPending ? 'Uploading…' : 'Add images'}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple onChange={onFiles} className="sr-only" />
          </label>
        )}
      </div>
      <p className="mt-1 text-sm text-muted">The first image is the main one. Uploads are resized and converted to WebP automatically. Changes here save straight away.</p>

      {images.isPending ? (
        <p className="mt-4 text-sm text-muted">Loading images…</p>
      ) : list.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted">No images yet. A product needs at least one before it can be published.</p>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {list.map((img, i) => (
            <li key={img.id} className="rounded-2xl border border-line p-2">
              <div className="relative aspect-square overflow-hidden rounded-xl bg-[#f4f8fc]">
                <img src={imageSrc(img.url)} alt={img.altText} className="size-full object-contain mix-blend-multiply" />
                {i === 0 && <span className="absolute top-2 left-2 rounded-full bg-navy px-2 py-0.5 text-xs font-semibold text-ice">Main</span>}
              </div>

              <label className="sr-only" htmlFor={`alt-${img.id}`}>Description of image {i + 1}</label>
              <input
                key={`${img.id}-${img.altText}`}
                id={`alt-${img.id}`}
                defaultValue={img.altText}
                placeholder="Describe the image"
                maxLength={200}
                onBlur={(e) => e.target.value.trim() !== img.altText && alt.mutate({ imageId: img.id, altText: e.target.value.trim() })}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), e.currentTarget.blur())} // Enter saves this, not the whole form
                className="mt-2 h-9 w-full rounded-lg border border-line px-2 text-sm"
              />

              <div className="mt-2 flex items-center gap-1">
                <button type="button" aria-label="Move left" disabled={busy || i === 0} onClick={() => move(i, i - 1)} className={iconButton}><ChevronLeft size={16} /></button>
                <button type="button" aria-label="Move right" disabled={busy || i === list.length - 1} onClick={() => move(i, i + 1)} className={iconButton}><ChevronRight size={16} /></button>
                {i > 0 && (
                  <button type="button" disabled={busy} onClick={() => move(i, 0)} className="h-8 rounded-full px-2 text-xs font-semibold hover:bg-[#f4f8fc]">Make main</button>
                )}
                <span className="flex-1" />
                {confirmRemove === img.id ? (
                  <>
                    <button type="button" disabled={busy} onClick={() => remove.mutate(img.id, { onSettled: () => setConfirmRemove(null) })} className="h-8 rounded-full bg-[#9b1c1c] px-2.5 text-xs font-semibold text-white">Remove</button>
                    <button type="button" onClick={() => setConfirmRemove(null)} className="h-8 rounded-full px-2 text-xs font-semibold">Keep</button>
                  </>
                ) : (
                  <button type="button" aria-label="Remove image" disabled={busy} onClick={() => setConfirmRemove(img.id)} className={`${iconButton} text-[#9b1c1c]`}><Trash2 size={16} /></button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm font-semibold text-[#9b1c1c]">
          {error instanceof ApiError ? error.message : 'Something went wrong. Try again.'}
        </p>
      )}
    </section>
  );
}