import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { LiveCampaign, ProductSummary } from '@/types/catalogue';
import Price from '@/components/catalogue/Price';
import CodeChip from '@/components/home/CodeChip';
import { gameTitle } from '@/lib/platforms';
import { formatMoney } from '@/lib/money';

type Props = {
  campaign: LiveCampaign | null | undefined;
  campaignProducts: ProductSummary[] | undefined;
  deals: ProductSummary[] | undefined;
};

const percentOff = (p: ProductSummary) =>
  p.compareAtPriceKobo ? Math.round((1 - p.minPriceKobo / p.compareAtPriceKobo) * 100) : 0;

// Each theme is a full set of colours, so text always stays readable on its background
const THEME = {
  navy: { section: 'bg-navy text-ice', button: 'bg-sky text-navy', highlight: 'from-sky to-lavender', badge: 'bg-lavender text-navy', ticker: 'bg-sky text-navy', pill: 'bg-navy text-ice', glow: true },
  sky: { section: 'bg-sky text-navy', button: 'bg-navy text-ice', highlight: 'from-navy to-[#4b3fa8]', badge: 'bg-navy text-ice', ticker: 'bg-navy text-ice', pill: 'bg-sky text-navy', glow: false },
  lavender: { section: 'bg-lavender text-navy', button: 'bg-navy text-ice', highlight: 'from-navy to-[#1d4ed8]', badge: 'bg-sky text-navy', ticker: 'bg-navy text-ice', pill: 'bg-sky text-navy', glow: false },
} as const;
type ThemeColours = (typeof THEME)[keyof typeof THEME];

export default function CampaignBanner({ campaign, campaignProducts, deals }: Props) {
  // A live campaign takes over the slot. Its products come from its collection, or today's deals.
  if (campaign) {
    const products = campaignProducts?.length ? campaignProducts : deals ?? [];
    return <CampaignSection campaign={campaign} products={products} />;
  }
  if (!deals || deals.length === 0) return null;
  return <WeeklyDeals deals={deals} />;
}


// Belt and braces: never send shoppers off-site, even if a bad link got saved somehow
const safeLink = (url: string) => (url.startsWith('/') && !url.startsWith('//') && !url.includes('\\') ? url : '/shop');

function CampaignSection({ campaign, products }: { campaign: LiveCampaign; products: ProductSummary[] }) {
  const t = THEME[campaign.theme];
  const top = products[0];

  // Split the headline around the highlighted words, which get the gradient
  const at = campaign.highlight ? campaign.headline.indexOf(campaign.highlight) : -1;
  const headline =
    at >= 0 ? (
      <>
        {campaign.headline.slice(0, at)}
        <span className={`bg-linear-to-r ${t.highlight} bg-clip-text text-transparent`}>{campaign.highlight}</span>
        {campaign.headline.slice(at + campaign.highlight.length)}
      </>
    ) : (
      campaign.headline
    );

  const offText =
    campaign.discountType === 'percentage' ? `${campaign.discountValue}% off`
      : campaign.discountType === 'fixed' && campaign.discountValue ? `${formatMoney(campaign.discountValue, 'NGN')} off`
        : '';

  return (
    <section aria-labelledby="camp-title" className={`relative overflow-hidden ${t.section}`}>
      {t.glow && <Glow />}
      <div className="container-page relative grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-[1.1fr_.9fr]">
        <div>
          {campaign.eyebrow && (
            <p className="mb-4 inline-flex items-center gap-2 font-mono text-xs tracking-[.12em] uppercase opacity-80">
              <span className="size-2 animate-pulse rounded-full bg-current" /> {campaign.eyebrow}
            </p>
          )}
          <h2 id="camp-title" className="font-display text-[48px] leading-[.86] uppercase sm:text-[72px] lg:text-[92px]">
            {headline}
          </h2>
          {campaign.subtext && <p className="mt-5 max-w-md text-lg opacity-75">{campaign.subtext}</p>}
          {campaign.discountCode && (
            <p className="mt-5 flex flex-wrap items-center gap-2 text-lg">
              Use <CodeChip code={campaign.discountCode} /> {offText && <>for {offText}</>} at checkout
            </p>
          )}
          <Link to={safeLink(campaign.ctaUrl)} className={`mt-7 inline-flex h-13 items-center gap-2 rounded-full px-7 font-semibold shadow-lift transition hover:-translate-y-0.5 ${t.button}`}>
            {campaign.ctaLabel} <ArrowRight size={18} />
          </Link>
          <Countdown endsAt={new Date(campaign.endsAt).getTime()} label="Time left on this campaign" />
        </div>

        {campaign.imageUrl ? (
          <img src={campaign.imageUrl} alt="" className="mx-auto w-full max-w-[520px] rounded-3xl object-cover shadow-lift" />
        ) : (
          top && <Spotlight product={top} colours={t} />
        )}
      </div>
      {products.length > 0 && <Ticker products={products} label={campaign.headline} colours={t} />}
    </section>
  );
}

// The automatic banner, shown when no campaign is live
function WeeklyDeals({ deals }: { deals: ProductSummary[] }) {
  const t = THEME.navy;
  const top = deals[0]; // the server already sorts biggest discount first
  const best = percentOff(top);

  // Sunday night, so "this week's" deals always have a real end
  const [endOfWeek] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
    d.setHours(23, 59, 59, 0);
    return d.getTime();
  });

  return (
    <section aria-labelledby="camp-title" className={`relative overflow-hidden ${t.section}`}>
      <Glow />
      <div className="container-page relative grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-[1.1fr_.9fr]">
        <div>
          <p className="mb-4 inline-flex items-center gap-2 font-mono text-xs tracking-[.12em] text-sky uppercase">
            <span className="size-2 animate-pulse rounded-full bg-sky" /> Price drops · this week
          </p>
          <h2 id="camp-title" className="font-display text-[48px] leading-[.86] uppercase sm:text-[72px] lg:text-[92px]">
            Up to <span className={`bg-linear-to-r ${t.highlight} bg-clip-text text-transparent`}>{best}% off</span> the gear on your wishlist
          </h2>
          <p className="mt-5 max-w-md text-lg opacity-70">Controllers, headsets, games and more, while stock lasts.</p>
          <Link to={`/p/${top.slug}`} className={`mt-7 inline-flex h-13 items-center gap-2 rounded-full px-7 font-semibold shadow-lift transition hover:-translate-y-0.5 ${t.button}`}>
            Grab the top deal <ArrowRight size={18} />
          </Link>
          <Countdown endsAt={endOfWeek} label="Time left on this week's deals" />
        </div>
        <Spotlight product={top} colours={t} />
      </div>
      <Ticker products={deals} label="This week's price drops" colours={t} />
    </section>
  );
}

function Glow() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -top-1/4 -right-[10%] aspect-square w-[60%] rounded-full bg-[radial-gradient(circle,rgb(123_187_255/.35),rgb(184_169_255/.15)_40%,transparent_70%)]"
    />
  );
}

// The lead product in a light circle, so its white photo background blends in
function Spotlight({ product, colours }: { product: ProductSummary; colours: ThemeColours }) {
  const off = percentOff(product);
  return (
    <Link to={`/p/${product.slug}`} className="group relative mx-auto aspect-square w-full max-w-[440px]" aria-label={off ? `${product.name}, ${off}% off` : product.name}>
      <div className="absolute inset-[6%] rounded-full bg-ice" />
      {product.imageUrl && (
        <img src={product.imageUrl} alt="" className="absolute inset-[16%] size-[68%] object-contain mix-blend-multiply transition duration-500 group-hover:scale-105 group-hover:-rotate-3" />
      )}
      <span className={`absolute top-[2%] right-[2%] grid aspect-square w-[30%] rotate-12 place-items-center rounded-full text-center shadow-lift ${colours.badge}`}>
        <span>
          <span className="block font-display text-[clamp(28px,5vw,48px)] leading-[.8]">{off ? `−${off}%` : 'Top'}</span>
          <span className="text-xs font-semibold">{off ? 'top deal' : 'pick'}</span>
        </span>
      </span>
    </Link>
  );
}

// Counts down to the end. The ending time comes from the campaign, or Sunday night for weekly deals.
function Countdown({ endsAt, label }: { endsAt: number; label: string }) {
  const [left, setLeft] = useState(() => Math.max(0, endsAt - Date.now()));

  useEffect(() => {
    const id = setInterval(() => setLeft(Math.max(0, endsAt - Date.now())), 1000);
    return () => clearInterval(id);
  }, [endsAt]);

  const s = Math.floor(left / 1000);
  const parts: [string, number][] = [
    ['days', Math.floor(s / 86400)],
    ['hrs', Math.floor(s / 3600) % 24],
    ['min', Math.floor(s / 60) % 60],
    ['sec', s % 60],
  ];

  return (
    <div className="mt-7 flex gap-2.5" role="timer" aria-label={label}>
      {parts.map(([unit, value]) => (
        <div key={unit} className="min-w-16 rounded-2xl border border-current/20 px-2 py-2.5 text-center">
          <span className="block font-mono text-2xl">{String(value).padStart(2, '0')}</span>
          <span className="text-xs opacity-60">{unit}</span>
        </div>
      ))}
    </div>
  );
}

// The strip that scrolls forever. The list is drawn twice and slid left by half its width,
// so the end joins the start without a jump. Hover pauses it.
function Ticker({ products, label, colours }: { products: ProductSummary[]; label: string; colours: ThemeColours }) {
  const items = (hidden: boolean) =>
    products.map((p) => {
      const off = percentOff(p);
      return (
        <li key={`${hidden}-${p.id}`} aria-hidden={hidden || undefined} className="flex shrink-0 items-center gap-3 px-7">
          <Link to={`/p/${p.slug}`} tabIndex={hidden ? -1 : undefined} className="font-semibold whitespace-nowrap hover:underline">
            {p.platforms.length ? gameTitle(p.name) : p.name}
          </Link>
          <Price kobo={p.minPriceKobo} compareAtKobo={p.compareAtPriceKobo} />
          {off > 0 && <span className={`rounded-md px-1.5 py-0.5 text-xs font-semibold ${colours.pill}`}>−{off}%</span>}
          <span aria-hidden="true" className="pl-4 opacity-50">✦</span>
        </li>
      );
    });

  return (
    <div className={`overflow-hidden ${colours.ticker}`}>
      <ul aria-label={label} className="flex w-max animate-marquee py-3.5 hover:[animation-play-state:paused]">
        {items(false)}
        {items(true)}
      </ul>
    </div>
  );
}