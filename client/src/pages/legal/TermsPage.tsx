import { Link } from 'react-router-dom';
import LegalLayout, { type LegalSection } from '@/components/legal/LegalLayout';
import { LEGAL } from '@/lib/legal';

const sections: LegalSection[] = [
  {
    id: 'about',
    title: 'About these terms',
    body: (
      <p>
        These terms cover using {LEGAL.store} and buying from it. By placing an order, you agree to them, along with
        our <Link to="/delivery-returns">delivery and returns policy</Link> and <Link to="/privacy">privacy policy</Link>.
        Nothing here takes away your rights under the Federal Competition and Consumer Protection Act 2018.
      </p>
    ),
  },
  {
    id: 'account',
    title: 'Your account',
    body: (
      <ul>
        <li>You can shop as a guest or with an account. Keep your password to yourself; you're responsible for what happens on your account.</li>
        <li>Tell us straight away if you think someone else has used it.</li>
        <li>We may suspend accounts used for fraud or abuse.</li>
      </ul>
    ),
  },
  {
    id: 'prices',
    title: 'Prices and currencies',
    body: (
      <ul>
        <li>Our prices are set in Nigerian naira (₦) and include any taxes that apply. Delivery is added at checkout.</li>
        <li>If you choose another currency, prices are converted using our exchange rates, so they're a guide. You're charged in the currency and amount shown at checkout.</li>
        <li>If we show a wrong price by mistake, we'll tell you before sending the order, and you can cancel for a full refund.</li>
      </ul>
    ),
  },
  {
    id: 'orders',
    title: 'Orders and payment',
    body: (
      <ul>
        <li>Your order is confirmed once payment goes through. We'll email you a confirmation.</li>
        <li>Payments are handled by Paystack. We never see or store your card details.</li>
        <li>Stock is held for you for 30 minutes while you pay. In the rare case something sells out at the same moment, we'll refund you for it in full.</li>
        <li>We may cancel and fully refund an order that looks fraudulent.</li>
      </ul>
    ),
  },
  {
    id: 'discounts',
    title: 'Discount codes',
    body: (
      <ul>
        <li>Each code has its own conditions, like dates, a minimum order or a limit on uses. They're checked at checkout.</li>
        <li>Codes can't be exchanged for cash. One code per order.</li>
        <li>If you return items bought with a code, the refund is based on what you actually paid.</li>
      </ul>
    ),
  },
  {
    id: 'delivery',
    title: 'Delivery, cancelling and returns',
    body: (
      <p>
        You can cancel until your order ships, and return most items within {LEGAL.returnDays} days of delivery.
        The full details are in our <Link to="/delivery-returns">delivery and returns policy</Link>.
      </p>
    ),
  },
  {
    id: 'content',
    title: 'Product information and credits',
    body: (
      <>
        <p>
          We work hard to describe products accurately, but photos and specs can differ slightly from the real thing.
          If something isn't as described, you can return it.
        </p>
        <p>
          Product details and images come partly from Open Icecat, and game information from{' '}
          <a href="https://rawg.io" target="_blank" rel="noreferrer">RAWG</a>. Product names, logos and images belong to their owners.
        </p>
      </>
    ),
  },
  {
    id: 'liability',
    title: 'Our responsibility to you',
    body: (
      <ul>
        <li>We're responsible for products being as described, working properly and arriving safely.</li>
        <li>We're not responsible for losses we couldn't have expected, or delays caused by things outside our control, like strikes or extreme weather.</li>
        <li>None of this limits our responsibility where the law doesn't allow it to be limited.</li>
      </ul>
    ),
  },
  {
    id: 'law',
    title: 'Law and disputes',
    body: (
      <p>
        These terms are governed by the laws of the Federal Republic of Nigeria. If something goes wrong, please contact us
        first at <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>. Most problems can be sorted out quickly.
        You can also contact the Federal Competition and Consumer Protection Commission (FCCPC).
      </p>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to these terms',
    body: <p>We may update these terms. The version that applies to an order is the one on this page when you placed it.</p>,
  },
];

export default function TermsPage() {
  return (
    <LegalLayout
      title="Terms of sale"
      intro={<p>The rules for buying from us: prices, payment, discount codes and what we're responsible for.</p>}
      sections={sections}
    />
  );
}