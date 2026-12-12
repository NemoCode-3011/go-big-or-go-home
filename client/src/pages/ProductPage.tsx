import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ApiError, apiGet } from "@/lib/api";
import type { ProductDetail, ProductListResponse } from "@/types/catalogue";
import AvailabilityBadge from "@/components/catalogue/AvailabilityBadge";
import Price from "@/components/catalogue/Price";
import ProductCard from "@/components/catalogue/ProductCard";
import ProductImage from "@/components/catalogue/ProductImage";
import ErrorState from "@/components/ui/ErrorState";
import NotFoundPage from "./NotFoundPage";
import { useCart } from "@/store/cart";
import WishlistButton from "@/components/wishlist/WishlistButton";
import ProductReviews, { ReviewSummaryLink } from "@/components/review/ProductReviews";
import { gameTitle, shortPlatform } from "@/lib/platforms";

export default function ProductPage() {
  const { product: slug = "" } = useParams();
  const query = useQuery({
    queryKey: ["product", slug],
    queryFn: () => apiGet<{ data: ProductDetail }>(`/products/${slug}`),
  });

  if (query.isPending) return <ProductSkeleton />;
  if (query.isError) {
    if (query.error instanceof ApiError && query.error.status === 404)
      return <NotFoundPage />;
    return (
      <div className="container-page py-14">
        <ErrorState onRetry={() => query.refetch()} />
      </div>
    );
  }

  // key: when you open a different product (e.g. from Related), React starts
  // ProductView fresh, so the selected variant resets.
  return <ProductView key={query.data.data.id} product={query.data.data} />;
}

type ProductViewProps = { product: ProductDetail };

// Separate component so its useState runs only once the data exists.
// (Hooks can't be called after an early return.)
function ProductView({ product }: ProductViewProps) {
  const defaultVariant =
    product.variants.find((v) => v.isDefault) ?? product.variants[0];
  const [selected, setSelected] = useState<Record<string, string>>(
    defaultVariant?.options ?? {},
  );
  const [activeImage, setActiveImage] = useState(0);
  const addToCart = useCart((s) => s.add);

  if (!defaultVariant) {
    return (
      <p className="container-page py-14">
        This product is currently unavailable.
      </p>
    );
  }

  // Option groups, e.g. ['Colour'] or ['Edition']
  const optionTypes = Object.keys(defaultVariant.options);

  // The variant whose options match every selected value
  const variant =
    product.variants.find((v) =>
      optionTypes.every((t) => v.options[t] === selected[t]),
    ) ?? defaultVariant;

  // Variant-specific images first, then general ones
  const images = product.images.filter(
    (img) => img.variantId === null || img.variantId === variant.id,
  );
  const mainImage = images[activeImage] ?? images[0];

  function choose(type: string, value: string) {
    const wanted = { ...selected, [type]: value };
    const exact = product.variants.find((v) =>
      optionTypes.every((t) => v.options[t] === wanted[t]),
    );
    const fallback = product.variants.find((v) => v.options[type] === value);
    setSelected((exact ?? fallback ?? defaultVariant).options);
    setActiveImage(0);
  }

  const outOfStock = variant.availability === "out_of_stock";
  // Games only have wide screenshots; everything else is a product photo on white
  const isGame = product.category.slug === "video-games";

  return (
    <div className="container-page pt-6 pb-28 lg:pt-10 lg:pb-16">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link to="/shop" className="hover:text-navy">
              Shop
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link
              to={`/c/${product.category.slug}`}
              className="hover:text-navy"
            >
              {product.category.name}
            </Link>
          </li>
          {product.subcategory && (
            <>
              <li aria-hidden="true">/</li>
              <li>
                <Link
                  to={`/c/${product.category.slug}?sub=${product.subcategory.slug}`}
                  className="hover:text-navy"
                >
                  {product.subcategory.name}
                </Link>
              </li>
            </>
          )}
        </ol>
      </nav>

      <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:gap-14">
        {/* Gallery */}
        <div className="min-w-0">
          <div
            className={`overflow-hidden rounded-card bg-surface ${isGame ? "aspect-[16/10]" : "aspect-square"}`}
          >
            <ProductImage
              src={mainImage?.url ?? null}
              alt={mainImage?.alt ?? product.name}
              eager
              fit={isGame ? "cover" : "contain"}
              className={`size-full ${isGame ? "" : "p-8"}`}
            />
          </div>
          {images.length > 1 && (
            // Scrolls sideways when there are more thumbnails than fit, instead of pushing off the page
            <div className="mt-3 flex gap-3 overflow-x-auto pb-1 [scrollbar-width:thin]">
              {images.map((img, i) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImage(i)}
                  aria-label={`Show image ${i + 1}`}
                  aria-current={i === activeImage}
                  className={`size-20 shrink-0 overflow-hidden rounded-xl border-2 bg-surface ${i === activeImage ? "border-navy" : "border-transparent"}`}
                >
                  <ProductImage
                    src={img.url}
                    alt=""
                    fit={isGame ? "cover" : "contain"}
                    className={`size-full ${isGame ? "" : "p-2"}`}
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div>
          {product.brand && (
            <p className="font-mono text-xs tracking-widest text-muted uppercase">
              {product.brand}
            </p>
          )}
          <h1 className="mt-2 font-display text-[clamp(2.25rem,4.5vw,3.5rem)] leading-[0.95] font-black uppercase italic break-words">
            {product.platformVersions.length > 0
              ? gameTitle(product.name)
              : product.name}
          </h1>
          <ReviewSummaryLink productId={product.id} />

          <div className="mt-5 space-y-2">
            <Price
              kobo={variant.priceKobo}
              compareAtKobo={variant.compareAtPriceKobo}
              size="lg"
            />
            <AvailabilityBadge availability={variant.availability} />
          </div>

          {/* Each platform is its own listing; switching takes you to that version's page */}
          {product.platformVersions.length > 1 && (
            <fieldset className="mt-7">
              <legend className="text-sm">
                <span className="font-semibold">Platform:</span>{" "}
                {
                  product.platformVersions.find((v) => v.slug === product.slug)
                    ?.label
                }
              </legend>
              <div className="mt-3 flex flex-wrap gap-2">
                {product.platformVersions.map((v) => {
                  const current = v.slug === product.slug;
                  return (
                    <Link
                      key={v.slug}
                      to={`/p/${v.slug}`}
                      replace
                      aria-current={current ? "page" : undefined}
                      className={`inline-flex min-h-11 items-center rounded-full border-2 px-4 text-sm font-semibold ${
                        current
                          ? "border-navy bg-navy text-ice"
                          : "border-line bg-white hover:border-navy"
                      }`}
                    >
                      {shortPlatform(v.label)}
                    </Link>
                  );
                })}
              </div>
            </fieldset>
          )}

          {optionTypes.map((type) => {
            // Unique values for this option, e.g. ['White', 'Midnight Black', 'Cosmic Red']
            const values = [
              ...new Set(
                product.variants.map((v) => v.options[type]).filter(Boolean),
              ),
            ];
            if (values.length < 2) return null; // nothing to choose between
            return (
              <fieldset key={type} className="mt-7">
                <legend className="text-sm">
                  <span className="font-semibold">{type}:</span>{" "}
                  {selected[type]}
                </legend>
                <div className="mt-3 flex flex-wrap gap-2">
                  {values.map((value) => {
                    const match = product.variants.find(
                      (v) => v.options[type] === value,
                    );
                    const unavailable = match?.availability === "out_of_stock";
                    const isSelected = selected[type] === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => choose(type, value)}
                        aria-pressed={isSelected}
                        className={`min-h-11 rounded-full border-2 px-4 text-sm font-semibold ${
                          isSelected
                            ? "border-navy bg-navy text-ice"
                            : "border-line bg-white hover:border-navy"
                        } ${unavailable ? "line-through opacity-60" : ""}`}
                      >
                        {value}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}

          {/* Desktop add to bag (mobile uses the bar at the bottom) */}
          <div className="mt-8 hidden items-center gap-3 lg:flex">
            <AddToBagButton
              disabled={outOfStock}
              className="flex flex-1"
              onAdd={() => addToCart(variant.id, variant.priceKobo)}
            />
            <WishlistButton productId={product.id} productName={product.name} className="size-14 shrink-0" />
          </div>

          {product.description && (
            <p className="mt-8 max-w-prose whitespace-pre-line text-muted">
              {product.description}
            </p>
          )}

          {product.specs.length > 0 && (
            <section className="mt-8">
              <h2 className="font-mono text-xs tracking-widest uppercase">
                Specifications
              </h2>
              <dl className="mt-3 divide-y divide-line border-y border-line">
                {product.specs.map((spec) => (
                  <div
                    key={spec.name}
                    className="flex justify-between gap-4 py-3 text-sm"
                  >
                    <dt className="text-muted">{spec.name}</dt>
                    <dd className="text-right font-medium">
                      {spec.value}
                      {spec.unit ? ` ${spec.unit}` : ""}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>
      </div>

      <ProductReviews productId={product.id} />

      <RelatedProducts product={product} />

      {/* Mobile bottom bar: always reachable while scrolling */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-4 border-t border-line bg-ice/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        <Price
          kobo={variant.priceKobo}
          compareAtKobo={variant.compareAtPriceKobo}
        />
        <AddToBagButton
          disabled={outOfStock}
          className="flex flex-1"
          onAdd={() => addToCart(variant.id, variant.priceKobo)}
        />
        <WishlistButton productId={product.id} productName={product.name} className="size-14 shrink-0" />
      </div>
    </div>
  );
}

type AddToBagButtonProps = {
  disabled: boolean;
  onAdd: () => void;
  className?: string;
};

function AddToBagButton({
  disabled,
  onAdd,
  className = "",
}: AddToBagButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onAdd}
      className={`h-14 items-center justify-center rounded-full bg-sky px-6 font-semibold disabled:cursor-not-allowed disabled:bg-line disabled:text-muted ${className}`}
    >
      {disabled ? "Out of stock" : "Add to bag"}
    </button>
  );
}

function RelatedProducts({ product }: ProductViewProps) {
  const { data } = useQuery({
    queryKey: ["related", product.slug],
    queryFn: () =>
      apiGet<ProductListResponse>("/products", {
        category: product.category.slug,
        limit: 5,
      }),
  });

  const items = data?.data.filter((p) => p.id !== product.id).slice(0, 4) ?? [];
  if (items.length === 0) return null;

  return (
    <section className="mt-16">
      <h2 className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-black uppercase italic">
        You might also like
      </h2>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-4">
        {items.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
}

function ProductSkeleton() {
  return (
    <div className="container-page grid animate-pulse gap-8 py-10 lg:grid-cols-2 lg:gap-14">
      <div className="aspect-square rounded-card bg-surface" />
      <div className="space-y-4">
        <div className="h-4 w-24 rounded bg-surface" />
        <div className="h-12 w-4/5 rounded bg-surface" />
        <div className="h-8 w-40 rounded bg-surface" />
        <div className="h-14 w-full rounded-full bg-surface" />
      </div>
    </div>
  );
}
