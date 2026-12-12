import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { apiGet, apiPost } from "@/lib/api";
import type { User } from "@/types/auth";
import { useCart } from "@/store/cart";
import { useWishlist } from "@/store/wishlist";

// Who's logged in? One cached query shared by the whole app (navbar, account, checkout…)
export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: () => apiGet<{ data: User | null }>("/auth/me"),
    staleTime: 5 * 60_000,
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: () => apiPost("/auth/logout"),
    onSuccess: () => {
      queryClient.setQueryData(["me"], { data: null });
      useCart.getState().clear(); // it's saved in the account; don't leave it on a shared device
      useWishlist.getState().clear(); // same for the wishlist
      navigate("/");
    },
  });
}
