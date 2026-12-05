import { useHome } from '@/hooks/useHome';
import CategoryShowcase from '@/components/home/CategoryShowcase';
import TrendingGear from '@/components/home/TrendingGear';

export default function HomePage() {
  const { data, isError, refetch } = useHome();

  return (
    <>
      {/* H3: the BREAK THE FRAME hero goes here */}

      {isError ? (
        <div className="container-page section-space text-center">
          <p className="text-muted">We couldn't load the store just now.</p>
          <button type="button" onClick={() => refetch()} className="mt-3 font-semibold underline">
            Try again
          </button>
        </div>
      ) : (
        <>
          <CategoryShowcase categories={data?.categories} />
          <TrendingGear trending={data?.trending} />
        </>
      )}
    </>
  );
}