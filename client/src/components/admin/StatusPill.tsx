const STYLE: Record<string, string> = {
  paid: "bg-[#e3f6ea] text-[#17663a]",
  unpaid: "bg-[#eef2f7] text-muted",
  failed: "bg-[#ffe8e8] text-[#9b1c1c]",
  abandoned: "bg-[#eef2f7] text-muted",
  "to ship": "bg-[#fff4d6] text-[#7a5200]",
  shipped: "bg-[#e3efff] text-[#1d4ed8]",
  delivered: "bg-[#e3f6ea] text-[#17663a]",
  cancelled: "bg-[#eef2f7] text-muted",
  "refund needed": "bg-[#ffe8e8] text-[#9b1c1c]",
  refunded: "bg-[#fff4d6] text-[#7a5200]",
  draft: "bg-[#eef2f7] text-muted",
  published: "bg-[#e3f6ea] text-[#17663a]",
  archived: "bg-[#e9e3d8] text-[#5c4a2a]",
  "in stock": "bg-[#e3f6ea] text-[#17663a]",
  low: "bg-[#fff4d6] text-[#7a5200]",
  "out of stock": "bg-[#ffe8e8] text-[#9b1c1c]",
    live: 'bg-[#e3f6ea] text-[#17663a]',
  scheduled: 'bg-[#e3efff] text-[#1d4ed8]',
  ended: 'bg-[#eef2f7] text-muted',
  'used up': 'bg-[#fff4d6] text-[#7a5200]',
  off: 'bg-[#eef2f7] text-muted',
    processing: 'bg-[#e3efff] text-[#1d4ed8]',
  processed: 'bg-[#e3f6ea] text-[#17663a]',
  'needs-attention': 'bg-[#ffe8e8] text-[#9b1c1c]',
  open: 'bg-[#fff4d6] text-[#7a5200]',
  resolved: 'bg-[#e3f6ea] text-[#17663a]',
    requested: 'bg-[#fff4d6] text-[#7a5200]',
  approved: 'bg-[#e3efff] text-[#1d4ed8]',
  rejected: 'bg-[#eef2f7] text-muted',
  declined: 'bg-[#ffe8e8] text-[#9b1c1c]',
  received: 'bg-[#e3efff] text-[#1d4ed8]',
  refunding: 'bg-[#fff4d6] text-[#7a5200]',
};

export function StatusPill({ status }: { status: string }) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap capitalize ${STYLE[status] ?? "bg-[#eef2f7]"}`}
    >
      {status}
    </span>
  );
}

export function orderStatus(paymentStatus: string, fulfilmentStatus: string) {
  if (paymentStatus === "refunded") return "refunded";
  if (paymentStatus === "pending") return "unpaid";
  if (paymentStatus !== "successful") return paymentStatus; // failed, abandoned
  if (fulfilmentStatus === "cancelled") return "refund needed";
  if (fulfilmentStatus === "processing") return "to ship";
  return fulfilmentStatus; // shipped, delivered
}

export function OrderStatus({
  paymentStatus,
  fulfilmentStatus,
}: {
  paymentStatus: string;
  fulfilmentStatus: string;
}) {
  return <StatusPill status={orderStatus(paymentStatus, fulfilmentStatus)} />;
}
