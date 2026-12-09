import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { ApiError, apiGet } from "@/lib/api";
import type { OrderDetail } from "@/types/order";
import OrderDetailView from "@/components/order/OrderDetailView";
import ErrorState from "@/components/ui/ErrorState";

export default function OrderDetailPage() {
  const { ref = "" } = useParams();
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ["my-order", ref],
    queryFn: () => apiGet<{ data: OrderDetail }>(`/account/orders/${ref}`),
  });

  return (
    <div>
      <Link
        to="/account/orders"
        className="mb-5 inline-flex items-center gap-2 text-sm font-semibold"
      >
        <ArrowLeft size={16} aria-hidden="true" /> All orders
      </Link>
      {isPending ? (
        <div className="h-60 animate-pulse rounded-card bg-surface" />
      ) : isError ? (
        error instanceof ApiError && error.status === 404 ? (
          <p className="rounded-card bg-white p-6 shadow-card">
            We couldn’t find that order in your account.
          </p>
        ) : (
          <ErrorState onRetry={() => refetch()} />
        )
      ) : (
        <OrderDetailView order={data.data} onChanged={() => refetch()} />
      )}
    </div>
  );
}
