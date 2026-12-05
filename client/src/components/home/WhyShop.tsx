import { ShieldCheck, ShoppingBag, Truck, Undo2 } from 'lucide-react';
import { useInView } from '@/hooks/useInView';
import SectionHeading from './SectionHeading';

const STEPS = [
  { icon: ShoppingBag, title: 'Order in minutes', text: 'Guest checkout or an account. Your bag follows you across devices.' },
  { icon: ShieldCheck, title: 'Pay securely', text: 'Card, bank or transfer through Paystack, in naira or US dollars.' },
  { icon: Truck, title: 'Delivered nationwide', text: 'All 36 states and the FCT. Lagos in 1–2 days, everywhere else in 2–7.' },
  { icon: Undo2, title: '7-day returns', text: 'Unopened, faulty or wrong? Send it back within 7 days of delivery.' },
];

export default function WhyShop() {
  // Plays once: the line draws and each step lights up in turn as the line reaches it
  const { ref, inView } = useInView<HTMLOListElement>({ threshold: 0.35, once: true });

  return (
    <section aria-labelledby="why-title" className="container-page section-space">
      <SectionHeading id="why-title" title="Why shop with us" intro="From tap to doorstep, without the stress." />

      <ol ref={ref} className="relative grid gap-9 lg:grid-cols-4 lg:gap-6">
        {/* The track: vertical on phones, horizontal on desktop */}
        <li aria-hidden="true" className="absolute top-12 bottom-12 left-[46px] w-1 overflow-hidden rounded bg-line lg:top-11 lg:right-[12.5%] lg:bottom-auto lg:left-[12.5%] lg:h-1 lg:w-auto">
          <span
            className={`absolute inset-0 origin-top bg-linear-to-b from-sky to-lavender transition-transform duration-[1400ms] ease-out lg:origin-left lg:bg-linear-to-r ${
              inView ? 'scale-100' : 'scale-y-0 lg:scale-x-0 lg:scale-y-100'
            }`}
          />
        </li>

        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className="relative grid grid-cols-[92px_1fr] items-center gap-5 lg:block lg:text-center">
            <div
              style={{ transitionDelay: inView ? `${i * 350}ms` : '0ms' }}
              className={`relative z-10 grid size-[92px] place-items-center rounded-full border-2 transition duration-500 lg:mx-auto lg:mb-6 ${
                inView ? 'scale-105 border-navy bg-navy text-sky' : 'border-line bg-white text-navy'
              }`}
            >
              <Icon size={36} strokeWidth={1.8} />
            </div>
            <div>
              <h3 className="font-display text-[28px] leading-[.95] uppercase">{title}</h3>
              <p className="mt-2 text-[15px] text-muted lg:mx-auto lg:max-w-[22em]">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}