import { Link } from "react-router-dom";
import type { ProductSummary } from "@/types/catalogue";
import AvailabilityBadge from "./AvailabilityBadge";
import Price from "./Price";
import ProductImage from "./ProductImage";
import { gameTitle, shortPlatform } from "@/lib/platforms";
import WishlistButton from "@/components/wishlist/WishlistButton";
type ProductCardProps = { product: ProductSummary };

export default function ProductCard({ product }: ProductCardProps) {
  // Games are the only products imported without a brand, so no brand means the image is a screenshot.
  const isGame = !product.brand;

  return (
    // The heart is a sibling of the link, not inside it: a button inside a link is invalid
    // HTML and confuses screen readers
    <div className="relative h-full transition duration-300 hover:-translate-y-1">
      <Link
        to={`/p/${product.slug}`}
        className="group flex h-full flex-col rounded-card bg-white p-3 shadow-card transition duration-300 hover:shadow-lift"
      >
        <div className="aspect-square overflow-hidden rounded-xl bg-surface">
          <ProductImage
            src={product.imageUrl}
            alt={product.imageAlt ?? product.name}
            fit={isGame ? "cover" : "contain"}
            className={`size-full transition duration-300 group-hover:scale-105 ${isGame ? "" : "p-4"}`}
          />
        </div>
        <div className="mt-3 flex flex-1 flex-col gap-1 px-1 pb-1">
          {product.brand && (
            <p className="font-mono text-[11px] tracking-wider text-muted uppercase">
              {product.brand}
            </p>
          )}
          <h3 className="line-clamp-2 leading-snug font-semibold">
            {isGame ? gameTitle(product.name) : product.name}
          </h3>
          {product.platforms.length > 0 && (
            <ul className="flex flex-wrap gap-1" aria-label="Platforms">
              {product.platforms.map((p) => (
                <li
                  key={p}
                  className="rounded-full border border-line px-2 py-0.5 text-[11px] font-semibold"
                >
                  {shortPlatform(p)}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-auto space-y-1 pt-2">
            <Price
              kobo={product.minPriceKobo}
              compareAtKobo={product.compareAtPriceKobo}
              from={product.minPriceKobo !== product.maxPriceKobo}
            />
            <AvailabilityBadge availability={product.availability} />
          </div>
        </div>
      </Link>
      <WishlistButton
        productId={product.id}
        productName={isGame ? gameTitle(product.name) : product.name}
        className="absolute top-5 right-5"
      />
    </div>
  );
}

// shown while loading
export function ProductCardSkeleton() {
  return (
    <div className="animate-pulse rounded-card bg-white p-3 shadow-card">
      <div className="aspect-square rounded-xl bg-surface" />
      <div className="mt-4 h-3 w-1/3 rounded bg-surface" />
      <div className="mt-2 h-4 w-4/5 rounded bg-surface" />
      <div className="mt-4 h-4 w-1/2 rounded bg-surface" />
    </div>
  );
}
