import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useMe } from '@/hooks/useAuth';
import { useProductReviews, useReviewEligibility } from '@/hooks/useReviews';
import Stars from './Stars';
import ReviewForm from './ReviewForm';

const date = (iso: string) => new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });

// The reviews section near the bottom of a product page
export default function ProductReviews({ productId }: { productId: number }) {
  const { data: me } = useMe();
  const signedIn = Boolean(me?.data);
  const { pathname, hash } = useLocation();
  const reviews = useProductReviews(productId);
  const eligibility = useReviewEligibility(productId, signedIn);
  const [writing, setWriting] = useState(false);
  const [sent, setSent] = useState(false);

  const summary = reviews.data?.pages[0].summary;
  const list = reviews.data?.pages.flatMap((p) => p.reviews) ?? [];

  // Arriving from "Review this item" (…#reviews): jump here once the section has loaded
  useEffect(() => {
    if (hash === '#reviews' && reviews.isSuccess) document.getElementById('reviews')?.scrollIntoView();
  }, [hash, reviews.isSuccess]);

  return (
    <section id="reviews" aria-labelledby="reviews-title" className="mt-16 scroll-mt-24">
      <h2 id="reviews-title" className="text-title font-semibold">Reviews</h2>

      {summary && summary.count > 0 ? (
        <div className="mt-4 flex flex-wrap items-center gap-6">
          <div>
            <p className="text-4xl font-semibold">{summary.average}</p>
            <Stars rating={summary.average ?? 0} />
            <p className="mt-1 text-sm text-muted">
              {summary.count} {summary.count === 1 ? 'review' : 'reviews'} from verified buyers
            </p>
          </div>
          {/* How the ratings split, 5 stars down to 1 */}
          <ul className="w-full max-w-xs space-y-1 text-sm" aria-label="Ratings breakdown">
            {summary.stars.map((n, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="w-12 text-muted">{5 - i} star</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-line">
                  <span className="block h-full rounded-full bg-[#f5a623]" style={{ width: `${(n / summary.count) * 100}%` }} />
                </span>
                <span className="w-6 text-right text-muted">{n}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        reviews.isSuccess && <p className="mt-2 text-muted">No reviews yet.</p>
      )}

      {/* Who can write one: a verified buyer whose order has been delivered */}
      <div className="mt-6">
        {sent ? (
          <p className="rounded-card bg-white p-4 text-sm shadow-card">Thanks! Your review will appear once our team has checked it.</p>
        ) : !signedIn ? (
          <p className="text-sm text-muted">
            Bought this?{' '}
            <Link to={`/login?next=${encodeURIComponent(pathname + '#reviews')}`} className="font-semibold text-navy underline">
              Sign in
            </Link>{' '}
            to review it once it's delivered.
          </p>
        ) : eligibility.data?.canReview ? (
          writing ? (
            <ReviewForm productId={productId} onDone={() => setSent(true)} />
          ) : (
            <button type="button" onClick={() => setWriting(true)} className="h-12 rounded-full bg-navy px-6 font-semibold text-ice">
              Write a review
            </button>
          )
        ) : eligibility.data?.reason === 'ALREADY_REVIEWED' ? (
          <p className="text-sm text-muted">
            {eligibility.data.existing?.status === 'pending'
              ? "Thanks for your review. It's waiting to be checked."
              : "You've reviewed this product."}
          </p>
        ) : eligibility.data?.reason === 'NOT_DELIVERED' ? (
          <p className="text-sm text-muted">You can review this once you've bought it and it has been delivered.</p>
        ) : null}
      </div>

      {list.length > 0 && (
        <ul className="mt-8 divide-y divide-line border-y border-line">
          {list.map((r) => (
            <li key={r.id} className="py-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Stars rating={r.rating} size={14} />
                {r.title && <p className="font-semibold">{r.title}</p>}
              </div>
              <p className="mt-2 whitespace-pre-line">{r.body}</p>
              <p className="mt-2 text-xs text-muted">
                {r.author} · Verified buyer · {date(r.createdAt)}
              </p>
            </li>
          ))}
        </ul>
      )}

      {reviews.hasNextPage && (
        <button
          type="button"
          onClick={() => reviews.fetchNextPage()}
          disabled={reviews.isFetchingNextPage}
          className="mt-6 h-11 rounded-full border border-line px-5 font-semibold"
        >
          {reviews.isFetchingNextPage ? 'Loading…' : 'Show more reviews'}
        </button>
      )}
    </section>
  );
}

// The small line under the product title: stars and a link down to the reviews
export function ReviewSummaryLink({ productId }: { productId: number }) {
  const { data } = useProductReviews(productId);
  const summary = data?.pages[0].summary;
  if (!summary || summary.count === 0) return null;
  return (
    <a href="#reviews" className="mt-3 inline-flex items-center gap-2 text-sm">
      <Stars rating={summary.average ?? 0} size={15} />
      <span className="font-semibold">{summary.average}</span>
      <span className="text-muted underline">
        {summary.count} {summary.count === 1 ? 'review' : 'reviews'}
      </span>
    </a>
  );
}
