import { Heart } from 'lucide-react';
import { useWishlist } from '@/store/wishlist';

type WishlistButtonProps = { productId: number; productName: string; className?: string };

// A heart that saves or unsaves a product. Works for guests too: their list lives in the browser.
export default function WishlistButton({ productId, productName, className = '' }: WishlistButtonProps) {
  const saved = useWishlist((s) => s.productIds.includes(productId));
  const toggle = useWishlist((s) => s.toggle);

  return (
    <button
      type="button"
      onClick={() => toggle(productId)}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${productName} from your wishlist` : `Save ${productName} to your wishlist`}
      className={`grid size-10 place-items-center rounded-full bg-white/90 shadow-card transition hover:scale-105 ${className}`}
    >
      <Heart size={20} className={saved ? 'fill-[#e11d48] text-[#e11d48]' : 'text-navy'} />
    </button>
  );
}
