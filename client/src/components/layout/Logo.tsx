import { Link } from 'react-router-dom';

type LogoProps = {
  onDark?: boolean;   // true when the logo sits on a navy background (footer, dark sections)
  compact?: boolean;  // true once you've scrolled: the logo shrinks with the nav
};

export default function Logo({ onDark = false, compact = false }: LogoProps) {
  const ink = onDark ? 'text-ice' : 'text-navy';

  return (
    <Link to="/" aria-label="GO BIG OR GO HOME, home" className="group relative inline-block shrink-0 py-1 select-none">
      {/* The whole badge leans up to the right, like the mockup */}
      <span
        className={`relative block origin-left -rotate-6 font-display leading-[.78] uppercase italic transition-transform duration-300 ${compact ? 'scale-[.82]' : ''}`}
      >
        <span className={`flex items-end text-[26px] lg:text-[32px] ${ink}`}>
          Go Big
          <span aria-hidden="true" className="mb-[.14em] ml-[.12em] h-[.13em] w-[.9em] -skew-x-[24deg] rounded-[2px] bg-[#3b82f6]" />
        </span>

        {/* Outer span plays the jolt once on load; the inner one plays it on hover.
            Two elements, so finishing a hover never replays the page-load animation. */}
        <span className="block animate-[logo-split_.7s_ease-out_.2s_both]">
          <span className="flex items-end gap-[.12em] pl-[.45em] group-hover:animate-[logo-split-again_.5s_ease-out]">
            <span className={`mb-[.08em] text-[15px] lg:text-[18px] ${ink}`}>Or</span>
            <span className="relative text-[26px] lg:text-[32px]">
              <span
                aria-hidden="true"
                className={`absolute inset-x-[-.08em] bottom-[.02em] h-[.42em] -skew-x-[24deg] ${onDark ? 'bg-[#2f7dff]/35' : 'bg-[#cfe4ff]'}`}
              />
              <span className="relative bg-linear-to-r from-[#7cc0ff] to-[#2f7dff] bg-clip-text pr-[.06em] text-transparent">Go Home</span>
            </span>
          </span>
        </span>

        {/* The crack: drawn once on load, again on hover. pathLength="1" lets the CSS treat the
            line's length as 1, whatever its real size, so the same animation fits any path. */}
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full overflow-visible">
          <path
            d="M64 -4 L58 30 L68 44 L54 62 L61 104"
            pathLength={1}
            className="animate-[crack_.8s_ease-out_.15s_both] fill-none stroke-white [stroke-dasharray:1]"
            strokeWidth={2.5}
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
          />
          <path
            d="M64 -4 L58 30 L68 44 L54 62 L61 104"
            pathLength={1}
            className="fill-none stroke-white opacity-0 [stroke-dasharray:1] [stroke-dashoffset:1] group-hover:animate-[crack-again_.6s_ease-out]"
            strokeWidth={2.5}
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </Link>
  );
}