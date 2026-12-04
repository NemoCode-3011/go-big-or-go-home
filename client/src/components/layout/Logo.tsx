import { Link } from 'react-router-dom';

type LogoProps = {
  onDark?: boolean; // true when the logo sits on a navy background
};

// Text wordmark until the real logo files arrive (APRD 16.1).
export default function Logo({ onDark = false }: LogoProps) {
  return (
    <Link
      to="/"
      aria-label="GO BIG OR GO HOME, home"
      className={`shrink-0 -skew-x-3 font-display text-[26px] leading-[0.82] font-black italic uppercase lg:text-[30px] ${
        onDark ? 'text-ice' : 'text-navy'
      }`}
    >
      <span className="block">Go Big</span>
      <span className="block [text-shadow:3px_3px_0_var(--color-sky)]">Or Go Home</span>
    </Link>
  );
}