import { Star } from 'lucide-react';

type StarsProps = { rating: number; size?: number; className?: string };

// Five stars, filled up to the rating (rounded to the nearest whole star).
// Screen readers hear "4.6 out of 5 stars" instead of five separate icons.
export default function Stars({ rating, size = 16, className = '' }: StarsProps) {
  const filled = Math.round(rating);
  return (
    <span role="img" aria-label={`${rating} out of 5 stars`} className={`inline-flex gap-0.5 ${className}`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={size}
          aria-hidden="true"
          className={n <= filled ? 'fill-[#f5a623] text-[#f5a623]' : 'fill-line text-line'}
        />
      ))}
    </span>
  );
}
