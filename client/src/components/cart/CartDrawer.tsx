import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useCart } from '@/store/cart';
import Drawer from '@/components/ui/Drawer';
import CartContents from './CartContents';

export default function CartDrawer() {
  const open = useCart((s) => s.drawerOpen);
  const closeDrawer = useCart((s) => s.closeDrawer);
  const { pathname } = useLocation();

  // Close when the page changes
  useEffect(() => {
    closeDrawer();
  }, [pathname, closeDrawer]);

  return (
    <Drawer open={open} onClose={closeDrawer} title="Your bag">
      <CartContents inDrawer />
    </Drawer>
  );
}