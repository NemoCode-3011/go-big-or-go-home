import CartContents from '@/components/cart/CartContents';

export default function CartPage() {
  return (
    <div className="container-page py-10 lg:py-14">
      <h1 className="font-display text-section font-black uppercase italic">Your bag</h1>
      <div className="mt-8">
        <CartContents />
      </div>
    </div>
  );
}