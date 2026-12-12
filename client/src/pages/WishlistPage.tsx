import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { apiPost } from '@/lib/api';
import { useWishlist } from '@/store/wishlist';
import ProductCard, { ProductCardSkeleton } from '@/components/catalogue/ProductCard';
import type { ProductSummary } from '@/types/catalogue';

export default function WishlistPage() {
  const productIds = useWishlist((s) => s.productIds);

  // Cards for whatever is saved (from the browser, kept in sync with the account)
  const { data, isPending } = useQuery({
    queryKey: ['wishlist-products', productIds],
    queryFn: () => apiPost<{ data: ProductSummary[] }>('/wishlist/products', { productIds }),
    enabled: productIds.length > 0,
    placeholderData: (previous) => previous, // keep the cards on screen while one is removed
  });

  const products = data?.data ?? [];

  return (
    <section className="container-page section-space">
      <h1 className="text-title font-semibold">Wishlist</h1>

      {productIds.length === 0 ? (
        <div className="mt-6 rounded-card bg-white p-8 text-center shadow-card">
          <p className="font-semibold">Nothing saved yet.</p>
          <p className="mt-1 text-sm text-muted">Tap the heart on any product to keep it here for later.</p>
          <Link to="/shop" className="mt-5 inline-flex h-12 items-center rounded-full bg-sky px-6 font-semibold">
            Browse the store
          </Link>
        </div>
      ) : (
        <>
          <p className="mt-2 text-sm text-muted">
            {productIds.length} saved {productIds.length === 1 ? 'item' : 'items'}. Choose an edition or colour on the product page.
          </p>
          <ul className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {isPending && !data
              ? productIds.slice(0, 4).map((id) => (
                  <li key={id}>
                    <ProductCardSkeleton />
                  </li>
                ))
              : products.map((product) => (
                  <li key={product.id}>
                    <ProductCard product={product} />
                  </li>
                ))}
          </ul>
          {/* Saved products the store no longer sells drop out of the list */}
          {data && products.length < productIds.length && (
            <p className="mt-6 text-sm text-muted">
              Some saved items aren't on sale any more, so they're not shown.
            </p>
          )}
        </>
      )}
    </section>
  );
}
