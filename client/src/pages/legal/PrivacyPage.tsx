import { Link } from 'react-router-dom';
import LegalLayout, { type LegalSection } from '@/components/legal/LegalLayout';
import { LEGAL } from '@/lib/legal';

const sections: LegalSection[] = [
  {
    id: 'who',
    title: 'Who we are',
    body: (
      <p>
        {LEGAL.store} is run by {LEGAL.owner} in Nigeria. We're the "data controller" for the personal data
        described here, which means we decide how it's used and we're responsible for looking after it.
        You can reach us at <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>.
      </p>
    ),
  },
  {
    id: 'what',
    title: 'What we collect',
    body: (
      <ul>
        <li><strong>Your account:</strong> name, email address, phone number and a password. We store your password scrambled (hashed with argon2), so we can never see it.</li>
        <li><strong>Your orders:</strong> what you bought, delivery address, phone number, what you paid and the order's progress.</li>
        <li><strong>Payments:</strong> Paystack handles your card or bank details. We never see or store them; we only get a payment reference and whether it worked.</li>
        <li><strong>Help and returns:</strong> the messages and any photos you send us. Photos are resized when uploaded, which also removes hidden details like where they were taken.</li>
        <li><strong>The newsletter:</strong> your email address and when you joined, only if you sign up.</li>
        <li><strong>Technical basics:</strong> your IP address, used briefly to stop abuse (like too many sign-in attempts).</li>
      </ul>
    ),
  },
  {
    id: 'why',
    title: 'Why we use it',
    body: (
      <>
        <p>The NDPA asks us to name a lawful reason for each use. Ours are:</p>
        <ul>
          <li><strong>To fulfil your order (contract):</strong> taking payment, delivering, keeping you updated, handling returns and refunds.</li>
          <li><strong>With your consent:</strong> sending the newsletter. You can unsubscribe whenever you like.</li>
          <li><strong>Legitimate interests:</strong> keeping accounts secure, stopping fraud and spam, and fixing problems with the site.</li>
          <li><strong>Legal obligation:</strong> keeping order and payment records that tax and accounting law require.</li>
        </ul>
        <p>We don't sell your data, and we don't use it for advertising.</p>
      </>
    ),
  },
  {
    id: 'sharing',
    title: 'Who we share it with',
    body: (
      <>
        <p>Only the services we need to run the store, and only what each one needs:</p>
        <ul>
          <li><strong>Paystack:</strong> to take payments and send refunds.</li>
          <li><strong>Our email provider:</strong> to send order updates, replies and (if you joined) the newsletter.</li>
          <li><strong>Cloudflare:</strong> to store images, including photos you send with a problem or return.</li>
          <li><strong>Our hosting provider:</strong> where the store and its database run.</li>
          <li><strong>Couriers:</strong> your name, phone number and address, so they can deliver.</li>
        </ul>
        <p>
          Some of these providers may store data outside Nigeria. Where that happens, we only use providers that protect
          it to a standard the NDPA accepts.
        </p>
      </>
    ),
  },
  {
    id: 'cookies',
    title: 'Cookies and storage',
    body: (
      <>
        <p>We keep this to the minimum:</p>
        <ul>
          <li><strong>One sign-in cookie,</strong> which keeps you signed in. The site can't work without it, so it doesn't need your permission.</li>
          <li><strong>Your browser's storage,</strong> for your bag and the currency you picked, so they're still there when you come back.</li>
        </ul>
        <p>There are no advertising or tracking cookies.</p>
      </>
    ),
  },
  {
    id: 'keeping',
    title: 'How long we keep it',
    body: (
      <ul>
        <li><strong>Your account:</strong> until you delete it.</li>
        <li><strong>Orders and payments:</strong> for as long as tax and accounting law requires, generally six years, even if you delete your account. They're kept, but no longer linked to an account.</li>
        <li><strong>Help messages, returns and their photos:</strong> along with the order they belong to.</li>
        <li><strong>The newsletter:</strong> until you unsubscribe. If you ask us to forget you, we delete your address completely.</li>
      </ul>
    ),
  },
  {
    id: 'rights',
    title: 'Your rights',
    body: (
      <>
        <p>Under the NDPA you can ask us to:</p>
        <ul>
          <li>tell you what personal data we hold about you, and give you a copy;</li>
          <li>correct anything that's wrong (you can also edit your details in <Link to="/account/settings">your account</Link>);</li>
          <li>delete your data (you can delete your account yourself in settings);</li>
          <li>stop or limit how we use it, or object to a particular use;</li>
          <li>give you your data in a format you can take elsewhere;</li>
          <li>withdraw your consent, for example by unsubscribing from the newsletter.</li>
        </ul>
        <p>
          Email <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a> and we'll reply within 30 days. If you're unhappy
          with how we've handled your data, you can complain to the Nigeria Data Protection Commission (NDPC).
        </p>
      </>
    ),
  },
  {
    id: 'security',
    title: 'Keeping it safe',
    body: (
      <p>
        The site runs over an encrypted connection (HTTPS), passwords are hashed, and staff only see the parts of the admin
        their role needs. Every change staff make is recorded. No system is perfectly secure, but if something ever went wrong,
        we'd tell you and the NDPC as the law requires.
      </p>
    ),
  },
  {
    id: 'children',
    title: 'Children',
    body: (
      <p>
        You need to be 18 or over to make an account or buy from us, or to have a parent or guardian do it for you.
        Some games carry age ratings, so please check them before buying for someone younger.
      </p>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to this policy',
    body: <p>If we change how we use your data, we'll update this page and the date at the top. For big changes, we'll email you too.</p>,
  },
];

export default function PrivacyPage() {
  return (
    <LegalLayout
      title="Privacy policy"
      intro={<p>What we collect about you, why, who sees it, and the control you have over it, in plain language.</p>}
      sections={sections}
    />
  );
}