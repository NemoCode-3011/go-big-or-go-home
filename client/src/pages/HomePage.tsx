import { useHome } from "@/hooks/useHome";
import CategoryShowcase from "@/components/home/CategoryShowcase";
import TrendingGear from "@/components/home/TrendingGear";
import CampaignBanner from "@/components/home/CampaignBanner";
import NewArrivals from "@/components/home/NewArrivals";
import WhyShop from "@/components/home/WhyShop";
import NewsletterOutro from "@/components/home/NewsletterOutro";
import { useEffect } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Hero from '@/components/home/Hero';

export default function HomePage() {
  const { data, isError, refetch } = useHome();

  // Scroll animations measure where things sit on the page. When the homepage data arrives,
  // everything below the fold moves down, so measure again or the animations fire in the wrong place.
  useEffect(() => {
    if (!data) return;
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(id);
  }, [data]);
  return (
    <>
      <Hero />
      {isError ? (
        <div className="container-page section-space text-center">
          <p className="text-muted">We couldn't load the store just now.</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-3 font-semibold underline"
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          <CategoryShowcase categories={data?.categories} />
          <TrendingGear trending={data?.trending} />
          <CampaignBanner campaign={data?.campaign} campaignProducts={data?.campaignProducts} deals={data?.deals} />
          <NewArrivals products={data?.newArrivals} />
        </>
      )}

      {/* These two don't need the homepage data, so they show even if it fails to load */}
      <WhyShop />
      <NewsletterOutro />
    </>
  );
}
