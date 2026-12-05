export type CheckoutResult = {
  status: 'successful' | 'failed' | 'abandoned' | 'pending' | 'not_found';
  order: {
    reference: string;
    email: string;
    currency: string;
    subtotal: number;
    deliveryFee: number;
    discount: number;
    total: number;
    items: { productName: string; variantName: string; quantity: number; lineTotal: number; imageUrl: string | null }[];
  } | null;
};