import type { Availability } from '@/types/catalogue';

const LABELS: Record<Availability, string> = {
  in_stock: 'In stock',
  low_stock: 'Low stock',
  out_of_stock: 'Out of stock',
};

const COLOURS: Record<Availability, string> = {
  in_stock: 'text-success',
  low_stock: 'text-warning',
  out_of_stock: 'text-error',
};

type AvailabilityBadgeProps = { availability: Availability };

export default function AvailabilityBadge({ availability }: AvailabilityBadgeProps) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-medium ${COLOURS[availability]}`}>
      <span aria-hidden="true" className="size-2 rounded-full bg-current" />
      {LABELS[availability]}
    </span>
  );
}