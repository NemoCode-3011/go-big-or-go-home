import { useRef, useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { ApiError, apiPost } from '@/lib/api';

gsap.registerPlugin(ScrollTrigger, useGSAP);

// Crack lines over the giant type, in a 1000 x 400 box stretched over the words.
// Thick navy lines cut through the letters; thin ice ones are the hairline fractures.
const CRACKS = [
  { d: 'M498 0 L512 64 L486 118 L520 176 L494 236 L530 300 L506 400', thin: false },
  { d: 'M512 64 L590 92 L640 80 L720 122', thin: true },
  { d: 'M486 118 L400 150 L352 136 L270 178 L210 166', thin: false },
  { d: 'M520 176 L610 214 L700 200 L790 246 L880 236', thin: true },
  { d: 'M494 236 L410 270 L330 262 L240 300', thin: false },
  { d: 'M530 300 L620 330 L680 360', thin: true },
];

export default function NewsletterOutro() {
  const section = useRef<HTMLElement>(null);
  const [email, setEmail] = useState('');

  const join = useMutation({
    mutationFn: (value: string) => apiPost('/newsletter', { email: value }),
    onSuccess: () => setEmail(''),
  });

  // As the section scrolls in, the words grow to full size, then the cracks draw across them.
  // gsap.matchMedia means none of it runs for people who've asked for reduced motion.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const paths = gsap.utils.toArray<SVGPathElement>('.crack');
        paths.forEach((p) => {
          const length = p.getTotalLength();
          gsap.set(p, { strokeDasharray: length, strokeDashoffset: length });
        });
        gsap
          .timeline({ scrollTrigger: { trigger: section.current, start: 'top 85%', end: 'center 55%', scrub: 0.5 } })
          .fromTo('.giant', { scale: 0.78, opacity: 0.35 }, { scale: 1, opacity: 1, ease: 'power2.out', duration: 0.6 }, 0)
          .to(paths, { strokeDashoffset: 0, ease: 'none', duration: 0.4, stagger: 0.04 }, 0.45);
      });
    },
    { scope: section },
  );

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (email.trim()) join.mutate(email.trim());
  };

  const errorMessage = join.error instanceof ApiError ? join.error.message : 'Something went wrong. Try again.';

  return (
    <section ref={section} aria-labelledby="nl-title" className="overflow-hidden bg-navy pt-20 pb-16 text-center text-ice sm:pt-32 sm:pb-24">
      <h2 id="nl-title" className="giant relative mx-auto inline-block origin-[50%_60%] font-display text-[clamp(60px,13vw,220px)] leading-[.82] tracking-[-.02em] uppercase">
        <span className="block">Go big.</span>
        <span className="block bg-linear-to-r from-sky to-lavender bg-clip-text text-transparent">Or go home.</span>
        <svg aria-hidden="true" viewBox="0 0 1000 400" preserveAspectRatio="none" className="pointer-events-none absolute -inset-x-[2%] -inset-y-[4%] size-[104%] overflow-visible">
          {CRACKS.map((c) => (
            <path
              key={c.d}
              d={c.d}
              className={`crack fill-none ${c.thin ? 'stroke-ice opacity-60' : 'stroke-navy'}`}
              strokeWidth={c.thin ? 1.5 : 5}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
      </h2>

      <div className="mx-auto mt-10 max-w-[560px] px-5 sm:mt-14">
        <p className="mb-5 text-ice/70">Drops, deals and restocks in your inbox. Once a week, no spam.</p>
        {join.isSuccess ? (
          <p role="status" className="font-semibold text-sky">You're on the list. See you in your inbox.</p>
        ) : (
          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-2 rounded-[22px] border border-ice/20 bg-ice/5 p-1.5 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-sky sm:flex-row sm:rounded-full">
            <label htmlFor="nl-email" className="sr-only">Email address</label>
            <input
              id="nl-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-12 min-w-0 flex-1 bg-transparent px-5 text-base text-ice outline-none placeholder:text-ice/50"
            />
            <button
              type="submit"
              disabled={join.isPending}
              className="h-12 rounded-full bg-sky px-7 font-semibold text-navy transition hover:-translate-y-0.5 disabled:opacity-60"
            >
              {join.isPending ? 'Joining…' : 'Join the list'}
            </button>
          </form>
        )}
        {join.isError && <p role="alert" className="mt-3 text-sm text-[#ffb4b4]">{errorMessage}</p>}
      </div>
    </section>
  );
}