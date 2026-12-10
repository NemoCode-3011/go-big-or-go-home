import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost } from "@/lib/api";
import type {
  OrderRefunds,
  PaymentIssue,
  RefundNeeded,
  RefundRow,
} from "@/types/admin";

export function usePaymentIssues(status: "open" | "resolved") {
  return useQuery({
    queryKey: ["admin", "payments", "issues", status],
    queryFn: async () =>
      (
        await apiGet<{ data: PaymentIssue[] }>(
          `/admin/payments/issues?status=${status}`,
        )
      ).data,
  });
}

export function useRefundsNeeded() {
  return useQuery({
    queryKey: ["admin", "payments", "refunds-needed"],
    queryFn: async () =>
      (await apiGet<{ data: RefundNeeded[] }>("/admin/payments/refunds-needed"))
        .data,
  });
}

export function useRefunds() {
  return useQuery({
    queryKey: ["admin", "payments", "refunds"],
    queryFn: async () =>
      (await apiGet<{ data: RefundRow[] }>("/admin/payments/refunds")).data,
  });
}

export function useOrderRefunds(reference: string) {
  return useQuery({
    queryKey: ["admin", "payments", "order", reference],
    queryFn: async () =>
      (
        await apiGet<{ data: OrderRefunds }>(
          `/admin/orders/${reference}/refunds`,
        )
      ).data,
  });
}

// Money changed: refresh everything that shows it
function useRefreshPayments() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["admin", "payments"] });
    qc.invalidateQueries({ queryKey: ["admin", "orders"] });
    qc.invalidateQueries({ queryKey: ["admin", "overview"] });
  };
}

export function usePaymentActions() {
  const refresh = useRefreshPayments();
  return {
    resolve: useMutation({
      mutationFn: ({ id, note }: { id: number; note: string }) =>
        apiPost(`/admin/payments/issues/${id}/resolve`, { note }),
      onSuccess: refresh,
    }),
    refund: useMutation({
      mutationFn: ({
        orderReference,
        amount,
        reason,
      }: {
        orderReference: string;
        amount: number;
        reason: string;
      }) =>
        apiPost(`/admin/orders/${orderReference}/refunds`, { amount, reason }),
      onSettled: refresh, // even on "no answer" a pending refund now exists, so refresh either way
    }),
    check: useMutation({
      mutationFn: async (reference: string) =>
        (
          await apiPost<{ data: { status: string } }>(
            `/admin/refunds/${reference}/sync`,
            {},
          )
        ).data,
      onSettled: refresh,
    }),
  };
}
