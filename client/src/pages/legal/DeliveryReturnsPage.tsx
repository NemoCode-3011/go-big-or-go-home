import { Link } from 'react-router-dom';
import LegalLayout, { type LegalSection } from '@/components/legal/LegalLayout';
import { LEGAL } from '@/lib/legal';

const sections: LegalSection[] = [
  {
    id: 'delivery',
    title: 'Delivery',
    body: (
      <ul>
        <li>We deliver across Nigeria. The fee and estimated delivery time for your area are shown at checkout, before you pay.</li>
        <li>When your order ships, we email you the courier's name and a tracking number.</li>
        <li>Please check your parcel when it arrives. If it's damaged, take a photo and <Link to="/order-lookup">tell us</Link> within 48 hours.</li>
        <li>If a delivery fails because no one was available, the courier will usually try again. Repeated failed deliveries may come back to us, and we'll contact you.</li>
      </ul>
    ),
  },
  {
    id: 'cancel',
    title: 'Cancelling an order',
    body: (
      <p>
        You can cancel any time before your order ships, from your order page (or <Link to="/order-lookup">Track an order</Link> if
        you checked out as a guest). We refund the full amount, including delivery, to the way you paid.
      </p>
    ),
  },
  {
    id: 'returns',
    title: 'Returns',
    body: (
      <>
        <p>
          You have <strong>{LEGAL.returnDays} days from delivery</strong> to request a return. Request it from your order page;
          your order page also shows the exact deadline.
        </p>
        <p><strong>If it's our mistake</strong> (it arrived damaged, it's faulty, it's the wrong item, or it isn't as described):</p>
        <ul>
          <li>we cover the cost of sending it back;</li>
          <li>we refund the item <strong>and</strong> your original delivery fee.</li>
        </ul>
        <p><strong>If you've changed your mind:</strong></p>
        <ul>
          <li>the item must be unopened, unused and in its original packaging (sealed games still sealed);</li>
          <li>you pay to send it back;</li>
          <li>we refund the item price. The original delivery fee isn't refunded.</li>
        </ul>
        <p>Photos really help when something's damaged or wrong. You can add up to three with your request.</p>
      </>
    ),
  },
  {
    id: 'not-returnable',
    title: 'What can’t be returned for a change of mind',
    body: (
      <ul>
        <li>Games, software or accessories whose seal or packaging has been opened.</li>
        <li>In-ear headphones and earbuds that have been unsealed, for hygiene reasons.</li>
      </ul>
    ),
  },
  {
    id: 'how',
    title: 'How returns work',
    body: (
      <ul>
        <li><strong>1. Request:</strong> choose the items and tell us why on your order page. We reply within one working day.</li>
        <li><strong>2. Send it back:</strong> once approved, we email you our returns address. Put your order reference on the parcel.</li>
        <li><strong>3. We check it:</strong> when it arrives, we inspect it and email you the outcome.</li>
        <li><strong>4a. Accepted:</strong> we refund you (including your delivery fee if it was our mistake).</li>
        <li><strong>4b. Not accepted:</strong> for example, if the damage happened after delivery, or a change-of-mind item has been opened. We'll explain why and send it back to you, with that delivery at your cost.</li>
      </ul>
    ),
  },
  {
    id: 'refunds',
    title: 'Refunds',
    body: (
      <ul>
        <li>Refunds go back to the way you paid, through Paystack.</li>
        <li>Once we've sent it, a refund usually shows up within 5 to 10 working days, depending on your bank.</li>
        <li>If you used a discount code, the refund is based on what you actually paid.</li>
      </ul>
    ),
  },
  {
    id: 'help',
    title: 'Something else wrong?',
    body: (
      <p>
        If your order hasn't arrived, something's missing, or there's a payment problem, use <strong>Need help?</strong> on your
        order page and we'll sort it out with you. This doesn't affect your rights under Nigerian consumer law.
      </p>
    ),
  },
];

export default function DeliveryReturnsPage() {
  return (
    <LegalLayout
      title="Delivery & returns"
      intro={<p>How delivery works, how to cancel, and how to send something back.</p>}
      sections={sections}
    />
  );
}