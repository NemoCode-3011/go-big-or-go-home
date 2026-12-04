import { Link } from 'react-router-dom';
import type { ProductSummary } from '@/types/catalogue';
import AvailabilityBadge from './AvailabilityBadge';
import Price from './Price';
import ProductImage from './ProductImage';

type ProductCardProps = { product: ProductSummary };

export default function ProductCard({ product }: ProductCardProps) {
  return (
    <Link
      to={`/p/${product.slug}`}
      className="group flex flex-col rounded-card bg-white p-3 shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-lift"
    >
      <div className="aspect-square overflow-hidden rounded-xl bg-surface">
        <ProductImage
          src={product.imageUrl}
          alt={product.imageAlt ?? product.name}
          className="size-full p-4 transition duration-300 group-hover:scale-105"
        />
      </div>
      <div className="mt-3 flex flex-1 flex-col gap-1 px-1 pb-1">
        {product.brand && <p className="font-mono text-[11px] tracking-wider text-muted uppercase">{product.brand}</p>}
        <h3 className="line-clamp-2 leading-snug font-semibold">{product.name}</h3>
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