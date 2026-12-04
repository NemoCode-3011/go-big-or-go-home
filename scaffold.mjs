// Creates the GO BIG OR GO HOME frontend folder structure.
// Run from the project root (where package.json is):  node scaffold.mjs
// Safe to re-run: existing files are never overwritten.
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';

const files = [
  // App shell
  'src/app/App.tsx',
  'src/app/router.tsx',
  'src/app/providers.tsx',

  // Assets
  'src/assets/hero/.gitkeep',
  'src/assets/brand/.gitkeep',

  // Shared UI
  'src/components/ui/Button.tsx',
  'src/components/ui/Input.tsx',
  'src/components/ui/Select.tsx',
  'src/components/ui/Badge.tsx',
  'src/components/ui/Skeleton.tsx',
  'src/components/ui/Spinner.tsx',
  'src/components/ui/EmptyState.tsx',
  'src/components/ui/ErrorState.tsx',
  'src/components/ui/Modal.tsx',
  'src/components/ui/Price.tsx',

  // Layout
  'src/components/layout/Container.tsx',
  'src/components/layout/AnnouncementBar.tsx',
  'src/components/layout/Navbar.tsx',
  'src/components/layout/MobileMenu.tsx',
  'src/components/layout/Footer.tsx',
  'src/components/layout/StoreLayout.tsx',
  'src/components/layout/AdminLayout.tsx',

  // Home
  'src/features/home/HomePage.tsx',
  'src/features/home/components/Hero.tsx',
  'src/features/home/components/CategoryGrid.tsx',
  'src/features/home/components/TrendingGear.tsx',
  'src/features/home/components/PromoCampaign.tsx',
  'src/features/home/components/NewArrivals.tsx',
  'src/features/home/components/TrustSection.tsx',
  'src/features/home/components/Newsletter.tsx',

  // Catalogue
  'src/features/catalogue/api.ts',
  'src/features/catalogue/types.ts',
  'src/features/catalogue/pages/CategoryPage.tsx',
  'src/features/catalogue/pages/ProductPage.tsx',
  'src/features/catalogue/pages/SearchPage.tsx',
  'src/features/catalogue/components/ProductCard.tsx',
  'src/features/catalogue/components/ProductGrid.tsx',
  'src/features/catalogue/components/FilterPanel.tsx',
  'src/features/catalogue/components/SortSelect.tsx',
  'src/features/catalogue/components/VariantPicker.tsx',
  'src/features/catalogue/components/ImageGallery.tsx',
  'src/features/catalogue/components/Reviews.tsx',

  // Cart
  'src/features/cart/store.ts',
  'src/features/cart/api.ts',
  'src/features/cart/CartPage.tsx',
  'src/features/cart/components/CartLine.tsx',
  'src/features/cart/components/CartSummary.tsx',

  // Checkout
  'src/features/checkout/api.ts',
  'src/features/checkout/CheckoutPage.tsx',
  'src/features/checkout/PaymentResultPage.tsx',
  'src/features/checkout/components/ContactForm.tsx',
  'src/features/checkout/components/AddressForm.tsx',
  'src/features/checkout/components/DeliveryOptions.tsx',
  'src/features/checkout/components/DiscountCode.tsx',
  'src/features/checkout/components/OrderSummary.tsx',

  // Account
  'src/features/account/api.ts',
  'src/features/account/useAuth.ts',
  'src/features/account/pages/LoginPage.tsx',
  'src/features/account/pages/RegisterPage.tsx',
  'src/features/account/pages/VerifyEmailPage.tsx',
  'src/features/account/pages/ForgotPasswordPage.tsx',
  'src/features/account/pages/ResetPasswordPage.tsx',
  'src/features/account/pages/AccountPage.tsx',
  'src/features/account/pages/OrdersPage.tsx',
  'src/features/account/pages/OrderDetailPage.tsx',
  'src/features/account/pages/AddressesPage.tsx',
  'src/features/account/pages/WishlistPage.tsx',
  'src/features/account/pages/GuestOrderLookupPage.tsx',

  // Setup builder
  'src/features/builder/api.ts',
  'src/features/builder/store.ts',
  'src/features/builder/BuilderPage.tsx',
  'src/features/builder/components/SetupTypePicker.tsx',
  'src/features/builder/components/SlotList.tsx',
  'src/features/builder/components/CompatibilityResults.tsx',

  // Admin
  'src/features/admin/api.ts',
  'src/features/admin/pages/DashboardPage.tsx',
  'src/features/admin/pages/ProductsPage.tsx',
  'src/features/admin/pages/ProductEditPage.tsx',
  'src/features/admin/pages/InventoryPage.tsx',
  'src/features/admin/pages/OrdersPage.tsx',
  'src/features/admin/pages/OrderDetailPage.tsx',
  'src/features/admin/pages/CustomersPage.tsx',
  'src/features/admin/pages/PromotionsPage.tsx',
  'src/features/admin/pages/DeliveryZonesPage.tsx',
  'src/features/admin/pages/ReviewsPage.tsx',
  'src/features/admin/pages/ContentPage.tsx',
  'src/features/admin/pages/DiscrepanciesPage.tsx',
  'src/features/admin/components/StatCard.tsx',
  'src/features/admin/components/charts/RevenueChart.tsx',
  'src/features/admin/components/charts/OrdersChart.tsx',
  'src/features/admin/components/charts/CategorySalesChart.tsx',
  'src/features/admin/components/charts/StatusBreakdownChart.tsx',

  // Legal
  'src/features/legal/PrivacyPage.tsx',
  'src/features/legal/TermsPage.tsx',
  'src/features/legal/DeliveryReturnsPage.tsx',
  'src/features/NotFoundPage.tsx',

  // Shared logic
  'src/hooks/useMediaQuery.ts',
  'src/hooks/useReducedMotion.ts',
  'src/lib/api.ts',
  'src/lib/queryClient.ts',
  'src/lib/money.ts',
  'src/lib/constants.ts',
  'src/types/api.ts',
];

let created = 0;
for (const f of files) {
  mkdirSync(dirname(f), { recursive: true });
  if (!existsSync(f)) { writeFileSync(f, ''); created++; }
}
console.log(`Done: ${created} files created, ${files.length - created} already existed.`);