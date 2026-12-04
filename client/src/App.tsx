import type { ComponentType } from "react";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import StoreLayout from "@/components/layout/StoreLayout";
import HomePage from "@/pages/HomePage";
import RequireAuth from "@/components/auth/RequireAuth";
import AuthLayout from "@/components/auth/AuthLayout";

// Lazy loading: a page's code downloads only when someone visits it.
// The type says: `load` returns a Promise of a module whose default export is a component.
function page(load: () => Promise<{ default: ComponentType }>) {
  return async () => ({ Component: (await load()).default });
}

const comingSoon = page(() => import("@/pages/ComingSoonPage"));
const categoryPage = page(() => import("@/pages/CategoryPage"));
const productPage = page(() => import("@/pages/ProductPage"));
const cartPage = page(() => import("@/pages/CartPage"));
const loginPage = page(() => import("@/pages/LoginPage"));
const registerPage = page(() => import("@/pages/RegisterPage"));
const verifyEmailPage = page(() => import("@/pages/VerifyEmailPage"));
const forgotPasswordPage = page(() => import("@/pages/ForgotPasswordPage"));
const resetPasswordPage = page(() => import("@/pages/ResetPasswordPage"));
const accountPage = page(() => import("@/pages/AccountPage"));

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
      { path: "cart", lazy: cartPage },
      { path: "checkout", lazy: comingSoon },
      { path: "checkout/result", lazy: comingSoon },
      {
        // Shared background and card; only the form inside changes
        element: <AuthLayout />,
        children: [
          { path: "login", lazy: loginPage },
          { path: "register", lazy: registerPage },
          { path: "verify-email", lazy: verifyEmailPage },
          { path: "forgot-password", lazy: forgotPasswordPage },
          { path: "reset-password", lazy: resetPasswordPage },
        ],
      },
      {
        // Everything inside needs a logged-in user
        element: <RequireAuth />,
        children: [
          { path: "account", lazy: accountPage },
          { path: "account/orders/:ref", lazy: comingSoon },
        ],
      },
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
