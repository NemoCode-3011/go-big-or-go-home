import { Outlet, ScrollRestoration } from 'react-router-dom';
import AnnouncementBar from './AnnouncementBar';
import Footer from './Footer';
import Navbar from './Navbar';
import TrilotBadge from './TrilotBadge';
import CartDrawer from '@/components/cart/CartDrawer';
import CartSync from '@/components/cart/CartSync';
import WishlistSync from '@/components/wishlist/WishlistSync';

// A layout route: the parts every store page shares.
// <Outlet /> is the slot where the current page (Home, Cart, ...) renders.
export default function StoreLayout() {
  return (
    <>
      {/* Keyboard users can skip straight past the navigation */}
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-navy px-4 py-2 text-ice focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <AnnouncementBar />
      <Navbar />
      <main id="main" className="min-h-[60svh]">
        <Outlet />
      </main>
      <Footer />
      <CartDrawer />
      <CartSync />
      <WishlistSync />
      {/* Sits above the "Add to bag" bar that product and builder pages pin to the bottom on phones */}
      <TrilotBadge demo="go-big-or-go-home" mobileLift={84} />
      <ScrollRestoration />
    </>
  );
}