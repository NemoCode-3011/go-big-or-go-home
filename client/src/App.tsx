import type { ComponentType } from "react";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import StoreLayout from "@/components/layout/StoreLayout";
import HomePage from "@/pages/HomePage";

// Lazy loading: a page's code downloads only when someone visits it.
// The type says: `load` returns a Promise of a module whose default export is a component.
function page(load: () => Promise<{ default: ComponentType }>) {
  return async () => ({ Component: (await load()).default });
}

// Placeholder for pages built in later milestones.
const comingSoon = page(() => import("@/pages/ComingSoonPage"));
const categoryPage = page(() => import("@/pages/CategoryPage"));
const productPage = page(() => import("@/pages/ProductPage"));
const cartPage = page(() => import('@/pages/CartPage'));

const router = createBrowserRouter([
  {
    // Every store page renders inside StoreLayout (announcement bar, navbar, footer).
    element: <StoreLayout />,
    children: [
      { index: true, element: <HomePage /> }, // not lazy: the homepage must load fastest
      { path: "shop", lazy: categoryPage },
      { path: "c/:category", lazy: categoryPage },
      { path: "p/:product", lazy: productPage },
      { path: "search", lazy: comingSoon },
      { path: "build", lazy: comingSoon },
      { path: 'cart', lazy: cartPage },
      { path: "checkout", lazy: comingSoon },
      { path: "checkout/result", lazy: comingSoon },
      { path: "login", lazy: comingSoon },
      { path: "register", lazy: comingSoon },
      { path: "verify-email", lazy: comingSoon },
      { path: "forgot-password", lazy: comingSoon },
      { path: "reset-password", lazy: comingSoon },
      { path: "account", lazy: comingSoon },
      { path: "account/orders/:ref", lazy: comingSoon },
      { path: "order-lookup", lazy: comingSoon },
      { path: "privacy", lazy: comingSoon },
      { path: "terms", lazy: comingSoon },
      { path: "delivery-returns", lazy: comingSoon },
      { path: "*", lazy: page(() => import("@/pages/NotFoundPage")) }, // * matches anything else
    ],
  },
  // Admin gets its own layout later, so it sits outside StoreLayout.
  { path: "admin/*", lazy: comingSoon },
]);

// The root component. QueryClientProvider is a "provider": it makes the
// server-data cache available to every component inside it.
export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
