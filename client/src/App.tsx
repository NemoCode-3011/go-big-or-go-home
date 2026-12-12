import type { ComponentType } from "react";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import StoreLayout from "@/components/layout/StoreLayout";
import HomePage from "@/pages/HomePage";
import RequireAuth from "@/components/auth/RequireAuth";
import AuthLayout from "@/components/auth/AuthLayout";
import AccountLayout from "@/components/account/AccountLayout";
import ServerWakeNotice from "./components/ui/ServerWakeNotice";
import RouteError from "@/components/ui/RouteError";

function page(load: () => Promise<{ default: ComponentType }>) {
  return async () => ({ Component: (await load()).default });
}

const comingSoon = page(() => import("@/pages/ComingSoonPage"));
const categoryPage = page(() => import("@/pages/CategoryPage"));
const productPage = page(() => import("@/pages/ProductPage"));
const cartPage = page(() => import("@/pages/CartPage"));
const wishlistPage = page(() => import("@/pages/WishlistPage"));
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
const acceptInvitePage = page(() => import("@/pages/admin/AcceptInvitePage"));
const adminLoginPage = page(() => import("@/pages/admin/AdminLoginPage"));
const requireStaffPage = page(() => import("@/components/admin/RequireStaff"));
const adminLayoutPage = page(() => import("@/components/admin/AdminLayout"));
const adminOverviewPage = page(() => import("@/pages/admin/OverviewPage"));
const adminTeamPage = page(() => import("@/pages/admin/TeamPage"));
const adminComingSoonPage = page(() => import("@/pages/admin/AdminComingSoon"));
const adminOrdersPage = page(() => import("@/pages/admin/OrdersPage"));
const adminOrderDetailPage = page(() => import("@/pages/admin/OrderDetailPage"));
const adminProductsPage = page(() => import("@/pages/admin/ProductsPage"));
const adminProductEditPage = page(() => import("@/pages/admin/ProductEditPage"));
const adminInventoryPage = page(() => import("@/pages/admin/InventoryPage"));
const adminPromotionsPage = page(() => import("@/pages/admin/PromotionsPage"));
const adminPromotionEditPage = page(() => import("@/pages/admin/PromotionEditPage"));
const adminCampaignsPage = page(() => import("@/pages/admin/CampaignsPage"));
const adminCampaignEditPage = page(() => import("@/pages/admin/CampaignEditPage"));
const adminCollectionsPage = page(() => import("@/pages/admin/CollectionsPage"));
const adminCollectionEditPage = page(() => import("@/pages/admin/CollectionEditPage"));
const adminNewsletterPage = page(() => import("@/pages/admin/NewsletterPage"));
const adminPaymentsPage = page(() => import("@/pages/admin/PaymentsPage"));
const adminProblemsPage = page(() => import("@/pages/admin/ProblemsPage"));
const adminReviewsPage = page(() => import("@/pages/admin/ReviewsPage"));
const adminProblemDetailPage = page(() => import("@/pages/admin/ProblemDetailPage"));
const adminReturnsPage = page(() => import("@/pages/admin/ReturnsPage"));
const adminReturnDetailPage = page(() => import("@/pages/admin/ReturnDetailPage"));

const router = createBrowserRouter([
  {
    element: <StoreLayout />,
    // If the layout itself fails, the error page fills the screen
    errorElement: <RouteError fullPage />,
    children: [
      {
        // A page that fails shows the error inside the layout, so the header and footer stay
        errorElement: <RouteError />,
        children: [
          { index: true, element: <HomePage /> },
          { path: "shop", lazy: categoryPage },
          { path: "c/:category", lazy: categoryPage },
          { path: "p/:product", lazy: productPage },
          { path: "search", lazy: searchPage },
          { path: "build", lazy: comingSoon },
          { path: "cart", lazy: cartPage },
          { path: "wishlist", lazy: wishlistPage },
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
          { path: "admin/invite", lazy: acceptInvitePage },
        ],
      },
    ],
  },
  { path: "admin/login", lazy: adminLoginPage, errorElement: <RouteError fullPage /> },
  {
    path: "admin",
    lazy: requireStaffPage,
    errorElement: <RouteError fullPage />,
    children: [
      {
        lazy: adminLayoutPage,
        children: [
          {
            // Same idea for the admin: a failing page keeps the sidebar
            errorElement: <RouteError />,
            children: [
              { index: true, lazy: adminOverviewPage },
              { path: "orders", lazy: adminOrdersPage },
              { path: "orders/:reference", lazy: adminOrderDetailPage },
              { path: "team", lazy: adminTeamPage },
              { path: "*", lazy: adminComingSoonPage },
              { path: "products", lazy: adminProductsPage },
              { path: "products/:id", lazy: adminProductEditPage },
              { path: "inventory", lazy: adminInventoryPage },
              { path: "promotions", lazy: adminPromotionsPage },
              { path: "promotions/:id", lazy: adminPromotionEditPage },
              { path: "campaigns", lazy: adminCampaignsPage },
              { path: "campaigns/:id", lazy: adminCampaignEditPage },
              { path: "collections", lazy: adminCollectionsPage },
              { path: "collections/:id", lazy: adminCollectionEditPage },
              { path: "newsletter", lazy: adminNewsletterPage },
              { path: "payments", lazy: adminPaymentsPage },
              { path: "problems", lazy: adminProblemsPage },
              { path: "reviews", lazy: adminReviewsPage },
              { path: "problems/:id", lazy: adminProblemDetailPage },
              { path: "returns", lazy: adminReturnsPage },
              { path: "returns/:id", lazy: adminReturnDetailPage },
            ],
          },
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