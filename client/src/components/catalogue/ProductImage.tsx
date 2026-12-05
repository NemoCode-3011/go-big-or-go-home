import { Gamepad2 } from 'lucide-react';

type ProductImageProps = {
  src: string | null;
  alt: string;
  className?: string;
  eager?: boolean; // true for images visible on first load (product page main image)
  fit?: 'contain' | 'cover'; // contain = product photos on white, cover = full-bleed art like game screenshots
};

// Shows a placeholder icon when a product has no image yet.
export default function ProductImage({ src, alt, className = '', eager = false, fit = 'contain' }: ProductImageProps) {
  if (!src) {
    return (
      <div aria-hidden="true" className={`grid place-items-center text-muted/50 ${className}`}>
        <Gamepad2 size={48} strokeWidth={1.5} />
      </div>
    );
  }

  // Product photos come with their own white backgrounds in all sorts of sizes.
  // Multiply blends white into whatever colour sits behind, so those white boxes disappear
  // into the frame. Screenshots fill the frame instead, so they skip the blend.
  const fitClass = fit === 'cover' ? 'object-cover' : 'object-contain mix-blend-multiply';

  return <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} className={`${fitClass} ${className}`} />;
}