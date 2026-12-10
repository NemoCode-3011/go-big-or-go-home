import type { ComponentType } from "react";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import StoreLayout from "@/components/layout/StoreLayout";
import HomePage from "@/pages/HomePage";
import RequireAuth from "@/components/auth/RequireAuth";
import AuthLayout from "@/components/auth/AuthLayout";
import AccountLayout from "@/components/account/AccountLayout";
import RequireStaff from "@/components/admin/RequireStaff";
import AdminLayout from "@/components/admin/AdminLayout";
import AcceptInvitePage from "@/pages/admin/AcceptInvitePage";
import OverviewPage from "@/pages/admin/OverviewPage";
import TeamPage from "@/pages/admin/TeamPage";
import AdminComingSoon from "./pages/admin/AdminComingSoon";
import AdminOrdersPage from "./pages/admin/OrdersPage";
import AdminOrderDetailPage from "./pages/admin/OrderDetailPage";
import AdminProductsPage from "./pages/admin/ProductsPage";
import ProductEditPage from "./pages/admin/ProductEditPage";
import AdminLoginPage from "./pages/admin/AdminLoginPage";
import InventoryPage from "./pages/admin/InventoryPage";
import PromotionsPage from "./pages/admin/PromotionsPage";
import PromotionEditPage from "./pages/admin/PromotionEditPage";
import CampaignsPage from "./pages/admin/CampaignsPage";
import CampaignEditPage from "./pages/admin/CampaignEditPage";
import CollectionsPage from "./pages/admin/CollectionsPage";
import CollectionEditPage from "./pages/admin/CollectionEditPage";
import NewsletterPage from "./pages/admin/NewsletterPage";
import PaymentsPage from "./pages/admin/PaymentsPage";
import ProblemsPage from "./pages/admin/ProblemsPage";
import ProblemDetailPage from "./pages/admin/ProblemDetailPage";
import ReturnsPage from "./pages/admin/ReturnsPage";
import ReturnDetailPage from "./pages/admin/ReturnDetailPage";
import ServerWakeNotice from "./components/ui/ServerWakeNotice";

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
const accountOverview = page(() => import("@/pages/account/OverviewPage"));
const accountAddresses = page(() => import("@/pages/account/AddressesPage"));
const accountSettings = page(() => import("@/pages/account/SettingsPage"));
const checkoutPage = page(() => import("@/pages/CheckoutPage"));
const checkoutResultPage = page(() => import("@/pages/CheckoutResultPage"));
const accountOrders = page(() => import("@/pages/account/OrdersPage"));
const accountOrderDetail = page(
  () => import("@/pages/account/OrderDetailPage"),
);
const orderLookupPage = page(() => import("@/pages/OrderLookupPage"));
const searchPage = page(() => import("@/pages/SearchPage"));
const collectionPage = page(() => import("@/pages/CollectionPage"));
const privacyPage = page(() => import("@/pages/legal/PrivacyPage"));
const termsPage = page(() => import("@/pages/legal/TermsPage"));
const deliveryReturnsPage = page(
  () => import("@/pages/legal/DeliveryReturnsPage"),
);

const router = createBrowserRouter([
  {
    element: <StoreLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "shop", lazy: categoryPage },
      { path: "c/:category", lazy: categoryPage },
      { path: "p/:product", lazy: productPage },
      { path: "search", lazy: searchPage },
      { path: "build", lazy: comingSoon },
      { path: "cart", lazy: cartPage },
      { path: "checkout", lazy: checkoutPage },
      { path: "checkout/result", lazy: checkoutResultPage },
      { path: "collections/:slug", lazy: collectionPage },

      {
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
        element: <RequireAuth />,
        children: [
          {
            path: "account",
            element: <AccountLayout />,
            children: [
              { index: true, lazy: accountOverview },
              { path: "addresses", lazy: accountAddresses },
              { path: "settings", lazy: accountSettings },
              { path: "orders", lazy: accountOrders },
              { path: "orders/:ref", lazy: accountOrderDetail },
            ],
          },
        ],
      },
      { path: "order-lookup", lazy: orderLookupPage },
      { path: "privacy", lazy: privacyPage },
      { path: "terms", lazy: termsPage },
      { path: "delivery-returns", lazy: deliveryReturnsPage },
      { path: "*", lazy: page(() => import("@/pages/NotFoundPage")) },
      { path: "admin/invite", element: <AcceptInvitePage /> },
    ],
  },
  { path: "admin/login", element: <AdminLoginPage /> },
  {
    path: "admin",
    element: <RequireStaff />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { index: true, element: <OverviewPage /> },
          { path: "orders", element: <AdminOrdersPage /> },
          { path: "orders/:reference", element: <AdminOrderDetailPage /> },
          { path: "team", element: <TeamPage /> },
          { path: "*", element: <AdminComingSoon /> },
          { path: "products", element: <AdminProductsPage /> },
          { path: "products/:id", element: <ProductEditPage /> },
          { path: "inventory", element: <InventoryPage /> },
          { path: "promotions", element: <PromotionsPage /> },
          { path: "promotions/:id", element: <PromotionEditPage /> },
          { path: "campaigns", element: <CampaignsPage /> },
          { path: "campaigns/:id", element: <CampaignEditPage /> },
          { path: "collections", element: <CollectionsPage /> },
          { path: "collections/:id", element: <CollectionEditPage /> },
          { path: "newsletter", element: <NewsletterPage /> },
          { path: "payments", element: <PaymentsPage /> },
          { path: "problems", element: <ProblemsPage /> },
          { path: "problems/:id", element: <ProblemDetailPage /> },
          { path: "returns", element: <ReturnsPage /> },
          { path: "returns/:id", element: <ReturnDetailPage /> },
        ],
      },
    ],
  },
]);

// The root component. QueryClientProvider is a "provider": it makes the
// server-data cache available to every component inside it.
export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <ServerWakeNotice />
    </QueryClientProvider>
  );
}
