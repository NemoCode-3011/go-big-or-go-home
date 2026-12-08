import { Link, useParams } from 'react-router-dom';
import ProductCard from '@/components/catalogue/ProductCard';
import { useCollectionPage } from '@/hooks/useCollectionPage';

export default function CollectionPage() {
  const { slug = '' } = useParams();
  const { data, isPending, isError } = useCollectionPage(slug);

  if (isPending) {
    return <div className="container-page section-space text-muted">Loading…</div>;
  }

  if (isError) {
    return (
      <div className="container-page section-space text-center">
        <h1 className="font-display text-5xl uppercase">Collection not found</h1>
        <p className="mt-3 text-muted">It may have ended. Have a look at everything else instead.</p>
        <Link to="/shop" className="mt-6 inline-flex h-12 items-center rounded-full bg-sky px-6 font-semibold">Shop everything</Link>
      </div>
    );
  }

  const { collection, products } = data;

  return (
    <div className="container-page section-space">
      {/* React 19 moves this into the page's <head> */}
      <title>{`${collection.name} · GO BIG OR GO HOME`}</title>

      <header className="mb-8 max-w-2xl">
        <p className="font-mono text-xs tracking-[.12em] text-muted uppercase">Collection</p>
        <h1 className="mt-2 font-display text-[48px] leading-[.9] uppercase sm:text-[72px]">{collection.name}</h1>
        {collection.description && <p className="mt-3 text-lg text-muted">{collection.description}</p>}
      </header>

      {products.length === 0 ? (
        <p className="text-muted">Nothing here right now. <Link to="/shop" className="font-semibold underline">Shop everything</Link></p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {products.map((p) => (
            <li key={p.id}><ProductCard product={p} /></li>
          ))}
        </ul>
      )}
    </div>
  );
}