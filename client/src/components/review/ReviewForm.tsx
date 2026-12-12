import { useState } from 'react';
import { Star } from 'lucide-react';
import { useSubmitReview } from '@/hooks/useReviews';

const WORDS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

export default function ReviewForm({ productId, onDone }: { productId: number; onDone: () => void }) {
  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const submit = useSubmitReview(productId);

  const tooShort = body.trim().length < 10;

  return (
    <form
      className="mt-4 space-y-4 rounded-card bg-white p-5 shadow-card"
      onSubmit={(e) => {
        e.preventDefault();
        if (rating === 0 || tooShort) return;
        submit.mutate({ rating, title, body }, { onSuccess: onDone });
      }}
    >
      {/* Real radio buttons under the stars, so the keyboard and screen readers work too */}
      <fieldset>
        <legend className="text-sm font-semibold">Your rating</legend>
        <div className="mt-2 flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer">
              <input
                type="radio"
                name="rating"
                value={n}
                checked={rating === n}
                onChange={() => setRating(n)}
                className="peer sr-only"
              />
              <Star
                size={28}
                aria-hidden="true"
                className={`rounded peer-focus-visible:outline-2 peer-focus-visible:outline-sky ${
                  n <= rating ? 'fill-[#f5a623] text-[#f5a623]' : 'fill-line text-line'
                }`}
              />
              <span className="sr-only">{n} {n === 1 ? 'star' : 'stars'}</span>
            </label>
          ))}
          {rating > 0 && <span className="ml-2 text-sm text-muted">{WORDS[rating]}</span>}
        </div>
      </fieldset>

      <label className="block text-sm font-semibold">
        Title <span className="font-normal text-muted">(optional)</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          className="mt-1 h-11 w-full rounded-xl border border-line px-3 font-normal"
        />
      </label>

      <label className="block text-sm font-semibold">
        Your review
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={2000}
          rows={5}
          className="mt-1 w-full rounded-xl border border-line px-3 py-2 font-normal"
        />
        <span className="mt-1 block text-xs font-normal text-muted">At least 10 characters. {body.length}/2000</span>
      </label>

      {submit.isError && (
        <p role="alert" className="text-sm font-semibold text-error">
          {submit.error instanceof Error ? submit.error.message : 'Something went wrong. Try again.'}
        </p>
      )}

      <button
        type="submit"
        disabled={rating === 0 || tooShort || submit.isPending}
        className="inline-flex h-12 items-center rounded-full bg-sky px-6 font-semibold disabled:cursor-not-allowed disabled:bg-line disabled:text-muted"
      >
        {submit.isPending ? 'Sending…' : 'Submit review'}
      </button>
      <p className="text-xs text-muted">Reviews are checked by our team before they appear.</p>
    </form>
  );
}
