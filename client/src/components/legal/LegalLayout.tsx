import type { ReactNode } from 'react';
import { LEGAL } from '@/lib/legal';

export type LegalSection = { id: string; title: string; body: ReactNode };

// Shared by the three policy pages: title, demo notice, contents list, then the sections
export default function LegalLayout({ title, intro, sections }: { title: string; intro: ReactNode; sections: LegalSection[] }) {
  return (
    <div className="container-page section-space">
      <title>{`${title} · ${LEGAL.store}`}</title>
      <article className="mx-auto max-w-3xl">
        <h1 className="font-display text-[44px] leading-[.9] uppercase sm:text-[64px]">{title}</h1>
        <p className="mt-3 text-sm text-muted">Last updated {LEGAL.updated}</p>

        <p className="mt-6 rounded-card bg-[#fff4d6] p-4 text-sm text-[#7a5200]">
          <strong>This is a portfolio demo.</strong> {LEGAL.store} isn't a real shop: nothing is sold or shipped, and
          payments run in Paystack's test mode, so no real money moves. These pages show how a real store's policies would read.
        </p>

        <div className="mt-6 text-lg text-muted">{intro}</div>

        <nav aria-label="On this page" className="mt-8 rounded-card bg-white p-5 shadow-card">
          <p className="text-sm font-semibold">On this page</p>
          <ol className="mt-2 grid list-decimal gap-1 pl-5 text-sm sm:grid-cols-2">
            {sections.map((s) => (
              <li key={s.id}><a href={`#${s.id}`} className="hover:underline">{s.title}</a></li>
            ))}
          </ol>
        </nav>

        {sections.map((s, i) => (
          <section key={s.id} id={s.id} className="mt-10 scroll-mt-28">
            <h2 className="text-xl font-semibold">{i + 1}. {s.title}</h2>
            {/* Plain readable text: spacing for paragraphs, bullets for lists */}
            <div className="leading-relaxed text-navy/85 [&_a]:font-semibold [&_a]:underline [&_li]:mt-1.5 [&_p]:mt-3 [&_strong]:text-navy [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
              {s.body}
            </div>
          </section>
        ))}

        <p className="mt-12 border-t border-line pt-6 text-sm text-muted">
          Questions about any of this? Email <a href={`mailto:${LEGAL.contactEmail}`} className="font-semibold underline">{LEGAL.contactEmail}</a>.
        </p>
      </article>
    </div>
  );
}