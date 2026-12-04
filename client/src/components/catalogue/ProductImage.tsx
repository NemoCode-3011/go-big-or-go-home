import { Gamepad2 } from 'lucide-react';

type ProductImageProps = {
  src: string | null;
  alt: string;
  className?: string;
  eager?: boolean; // true for images visible on first load (product page main image)
};

// Shows a placeholder icon when a product has no image yet.
export default function ProductImage({ src, alt, className = '', eager = false }: ProductImageProps) {
  if (!src) {
    return (
      <div aria-hidden="true" className={`grid place-items-center text-muted/50 ${className}`}>
        <Gamepad2 size={48} strokeWidth={1.5} />
      </div>
    );
  }
  return <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} className={`object-contain ${className}`} />;
}