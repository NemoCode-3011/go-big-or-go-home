const dateFormat = new Intl.DateTimeFormat("en-NG", { dateStyle: "medium" });
const dateTimeFormat = new Intl.DateTimeFormat("en-NG", {
  dateStyle: "medium",
  timeStyle: "short",
});

export const formatDate = (iso: string) => dateFormat.format(new Date(iso));
export const formatDateTime = (iso: string) =>
  dateTimeFormat.format(new Date(iso));

type Tone = "success" | "warning" | "error" | "neutral";

// One place that turns two database statuses into one label for customers
export function orderStatus(o: {
  paymentStatus: string;
  fulfilmentStatus: string;
}): { label: string; tone: Tone } {
  if (o.paymentStatus === "pending")
    return { label: "Awaiting payment", tone: "warning" };
  if (o.fulfilmentStatus === "cancelled")
    return { label: "Cancelled", tone: "error" };
  if (o.paymentStatus === "failed" || o.paymentStatus === "abandoned")
    return { label: "Not paid", tone: "neutral" };
  if (o.paymentStatus === "refunded")
    return { label: "Refunded", tone: "neutral" };
  switch (o.fulfilmentStatus) {
    case "shipped":
      return { label: "Shipped", tone: "success" };
    case "delivered":
      return { label: "Delivered", tone: "success" };
    case "cancelled":
      return { label: "Cancelled", tone: "error" };
    default:
      return { label: "Processing", tone: "neutral" };
  }
}

export const TONE_CLASSES: Record<Tone, string> = {
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  error: "bg-error/10 text-error",
  neutral: "bg-sky/30 text-navy",
};
