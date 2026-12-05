import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

type SectionHeadingProps = {
  id: string;           
  title: string;
  intro?: string;
  link?: { to: string; label: string };
  dark?: boolean;        
};

export default function SectionHeading({ id, title, intro, link, dark = false }: SectionHeadingProps) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-4 sm:mb-16">
      <div>
        <h2 id={id} className="font-display text-[40px] leading-[.9] uppercase sm:text-[64px] lg:text-[72px]">
          {title}
        </h2>
        {intro && <p className={`mt-2 max-w-xl ${dark ? 'text-ice/70' : 'text-muted'}`}>{intro}</p>}
      </div>
      {link && (
        <Link to={link.to} className="inline-flex items-center gap-2 py-2 font-semibold whitespace-nowrap hover:underline">
          {link.label} <ArrowRight size={18} />
        </Link>
      )}
    </div>
  );
}