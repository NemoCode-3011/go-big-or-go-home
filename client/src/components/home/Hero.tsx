import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDown,
  ArrowRight,
  Gamepad2,
  ShieldCheck,
  Truck,
  Undo2,
} from "lucide-react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import "./hero.css";

gsap.registerPlugin(ScrollTrigger, useGSAP);

// Each product on the artwork: where it links, its parallax depth (d) and how it floats (bob).
const PRODUCTS = [
  {
    key: "ctrl",
    img: "controller",
    w: 860,
    h: 690,
    to: "/c/controllers",
    label: "Controllers",
    d: 8,
    bob: [10, 2, 6, 0],
    sheen: true,
  },
  {
    key: "case",
    img: "case",
    w: 497,
    h: 777,
    to: "/c/video-games",
    label: "Games",
    d: 14,
    bob: [12, 3, 5.2, 0.6],
  },
  {
    key: "headset",
    img: "headset",
    w: 819,
    h: 764,
    to: "/c/gaming-peripherals?sub=headsets",
    label: "Headsets",
    d: 13,
    bob: [11, -2.5, 6.6, 1.1],
  },
  {
    key: "console",
    img: "console",
    w: 350,
    h: 805,
    to: "/c/consoles-handhelds?sub=home-consoles",
    label: "Consoles",
    d: 11,
    bob: [9, 1.5, 7, 0.3],
  },
  {
    key: "handheld",
    img: "handheld",
    w: 1040,
    h: 581,
    to: "/c/consoles-handhelds?sub=handhelds",
    label: "Handhelds",
    d: 15,
    bob: [13, -3, 4.6, 1.6],
  },
];

// The floating cross / circle / square / triangle
const SYMBOLS = [
  {
    key: "s1",
    d: 18,
    bob: [8, 14, 9, 0],
    svg: <path d="M38 6h24v32h32v24H62v32H38V62H6V38h32z" fill="#7BBBFF" />,
  },
  {
    key: "s2",
    d: 17,
    bob: [7, -20, 11, 2],
    svg: (
      <circle
        cx="50"
        cy="50"
        r="36"
        fill="none"
        stroke="#B8A9FF"
        strokeWidth="18"
      />
    ),
  },
  {
    key: "s3",
    d: 19,
    bob: [9, 18, 10, 1],
    svg: (
      <rect
        x="18"
        y="18"
        width="64"
        height="64"
        rx="6"
        transform="rotate(20 50 50)"
        fill="none"
        stroke="#B8A9FF"
        strokeWidth="15"
      />
    ),
  },
  {
    key: "s4",
    d: 16,
    bob: [8, -16, 8.5, 0.4],
    svg: (
      <path
        d="M50 10 92 86H8z"
        fill="none"
        stroke="#7BBBFF"
        strokeWidth="15"
        strokeLinejoin="round"
      />
    ),
  },
];

const SHARDS = [
  { key: "sh1", d: 22, bob: [6, 30, 8, 0] },
  { key: "sh2", d: 24, bob: [5, -25, 7.4, 0] },
  { key: "sh3", d: 20, bob: [6, 22, 9.4, 0] },
  { key: "sh4", d: 24, bob: [5, -28, 7.8, 0] },
];

const TRUST = [
  { icon: Gamepad2, lines: ["Authentic gaming", "products"] },
  { icon: ShieldCheck, lines: ["Secure", "checkout"] },
  { icon: Truck, lines: ["Delivery to", "every state"] },
  { icon: Undo2, lines: ["7-day", "returns"] },
];

// The data-* attributes are read by the animation code below, the same way the prototype did it
const bobData = ([amp, rot, dur, delay]: number[]) => ({
  "data-amp": amp,
  "data-rot": rot,
  "data-dur": dur,
  "data-delay": delay,
});

// Light streaks flying out of the centre of the portal, like jumping to warp speed.
// Each streak starts near the middle, speeds up as it travels out and respawns when it leaves.
function startWarp(canvas: HTMLCanvasElement, isRunning: () => boolean) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const dpr = Math.min(window.devicePixelRatio || 1, 2); // sharp on retina screens, capped so phones stay fast
  let w = 0;
  let h = 0;
  let raf = 0;

  const resize = () => {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  const spawn = (d = 0) => ({
    angle: Math.random() * Math.PI * 2,
    d,
    speed: 0.002 + Math.random() * 0.005,
  });
  const stars = Array.from({ length: 110 }, () => spawn(Math.random()));

  const draw = () => {
    raf = requestAnimationFrame(draw);
    if (!isRunning()) return;
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;
    const r = Math.min(w, h) / 2;
    for (const s of stars) {
      s.d += s.speed * (1 + s.d * 4); // the further out, the faster: that's what sells the depth
      if (s.d > 1) Object.assign(s, spawn());
      const tail = Math.max(0, s.d - 0.04 - s.d * 0.12);
      ctx.strokeStyle = `rgba(200, 225, 255, ${Math.min(1, s.d * 1.5)})`;
      ctx.lineWidth = 0.5 + s.d * 2;
      ctx.beginPath();
      ctx.moveTo(
        cx + Math.cos(s.angle) * tail * r,
        cy + Math.sin(s.angle) * tail * r,
      );
      ctx.lineTo(
        cx + Math.cos(s.angle) * s.d * r,
        cy + Math.sin(s.angle) * s.d * r,
      );
      ctx.stroke();
    }
  };
  draw();

  return () => {
    cancelAnimationFrame(raf);
    observer.disconnect();
  };
}

export default function Hero() {
  const root = useRef<HTMLElement>(null);
  const [openKey, setOpenKey] = useState<string | null>(null); // which product label is showing on touch screens
  const [canPause, setCanPause] = useState(false);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const syncRef = useRef<() => void>(() => {});

  // On touch screens there's no hover, so the first tap shows the label and the second follows the link
  const onProductClick = (key: string) => (e: MouseEvent) => {
    if (window.matchMedia("(hover: none)").matches && openKey !== key) {
      e.preventDefault();
      setOpenKey(key);
    }
  };
  useEffect(() => {
    if (!openKey) return;
    const close = (e: globalThis.MouseEvent) => {
      if (!(e.target as Element).closest(".hero-prod")) setOpenKey(null);
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [openKey]);

  const togglePause = () => {
    pausedRef.current = !pausedRef.current;
    setPaused(pausedRef.current);
    syncRef.current();
  };

  useGSAP(
    () => {
      const hero = root.current!;
      const stage = hero.querySelector<HTMLElement>(".hero-stage")!;
      const ctrl = stage.querySelector<HTMLElement>(".hero-ctrl")!;
      const ctrlPx = ctrl.querySelector<HTMLElement>(".hero-px")!;
      const layers = gsap.utils
        .toArray<HTMLElement>(".hero-layer:not(.hero-wall):not(.hero-warp)")
        .map((el) => ({
          el,
          px: el.querySelector<HTMLElement>(".hero-px"),
          d: Number(el.dataset.d) || 0,
        }));
      const CX = 64.7; // the centre of the hole, as % of the stage: everything bursts out from here
      const CY = 49;

      const mm = gsap.matchMedia();
      mm.add(
        {
          motion: "(prefers-reduced-motion: no-preference)",
          fine: "(pointer: fine)",
          mobile: "(max-width: 899px)",
        },
        (ctx) => {
          const { motion, fine, mobile } = ctx.conditions as {
            motion: boolean;
            fine: boolean;
            mobile: boolean;
          };
          if (!motion) return; // reduced motion: everything stays still, in its final place
          const loops: gsap.core.Animation[] = [];
          let visible = true;
          let onMove: ((e: PointerEvent) => void) | undefined;
          let onLeave: (() => void) | undefined;

          // ---------- Mouse parallax (switched on once the entrance has finished) ----------
          const attachPointer = () => {
            if (!fine || mobile) return;
            const movers = layers
              .filter((l) => l.d && l.px)
              .map((l) => ({
                d: l.d,
                x: gsap.quickTo(l.px!, "x", {
                  duration: 0.9,
                  ease: "power3.out",
                }),
                y: gsap.quickTo(l.px!, "y", {
                  duration: 0.9,
                  ease: "power3.out",
                }),
              }));
            const tiltX = gsap.quickTo(ctrlPx, "rotationX", {
              duration: 0.7,
              ease: "power3.out",
            });
            const tiltY = gsap.quickTo(ctrlPx, "rotationY", {
              duration: 0.7,
              ease: "power3.out",
            });
            const glow = gsap.quickTo(".hero-glow.is-hot", "opacity", {
              duration: 0.5,
            });
            const clamp = gsap.utils.clamp(-1.4, 1.4);
            onMove = (e) => {
              const r = hero.getBoundingClientRect();
              const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
              const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
              movers.forEach((m) => {
                m.x(-nx * m.d * 1.4);
                m.y(-ny * m.d * 0.9);
              });
              const c = ctrl.getBoundingClientRect();
              const dx = (e.clientX - (c.left + c.width / 2)) / (c.width / 2);
              const dy = (e.clientY - (c.top + c.height / 2)) / (c.height / 2);
              tiltY(clamp(dx) * 12);
              tiltX(clamp(dy) * -10);
              glow(gsap.utils.clamp(0, 0.9, 1.2 - Math.hypot(dx, dy) * 0.55));
            };
            onLeave = () => {
              movers.forEach((m) => {
                m.x(0);
                m.y(0);
              });
              tiltX(0);
              tiltY(0);
              glow(0);
            };
            hero.addEventListener("pointermove", onMove);
            hero.addEventListener("pointerleave", onLeave);
          };

          // ---------- 1. The break-in entrance ----------
          // Everything starts deep inside the hole: tiny, blurred and spun. Then the wall flashes,
          // the screen shakes, the controller punches out and the rest explodes into place.
          gsap.set(ctrlPx, { transformPerspective: 900 });
          const holeX = (stage.offsetWidth * CX) / 100;
          const holeY = (stage.offsetHeight * CY) / 100;
          const intro = gsap.timeline({ onComplete: attachPointer });

          intro
            .fromTo(
              ".hero-flash",
              { opacity: 0, scale: 0.2 },
              { opacity: 1, scale: 1.2, duration: 0.3, ease: "power2.out" },
              0.15,
            )
            .to(
              ".hero-flash",
              { opacity: 0, duration: 0.9, ease: "power2.in" },
              0.45,
            )
            .fromTo(
              stage,
              { x: -7, y: 4 },
              {
                x: 7,
                y: -4,
                duration: 0.05,
                repeat: 7,
                yoyo: true,
                ease: "none",
                clearProps: "x,y",
              },
              0.25,
            )
            .from(
              ctrlPx,
              {
                scale: 0.25,
                opacity: 0,
                filter: "blur(14px)",
                duration: 1.1,
                ease: "back.out(1.6)",
                clearProps: "filter",
              },
              0.22,
            );

          gsap.utils
            .toArray<HTMLElement>(
              ".hero-layer:not(.hero-ctrl):not(.hero-wall):not(.hero-glow):not(.hero-warp) .hero-px",
            )
            .forEach((px, i) => {
              const layer = px.closest<HTMLElement>(".hero-layer")!;
              const dx = holeX - (layer.offsetLeft + layer.offsetWidth / 2);
              const dy = holeY - (layer.offsetTop + layer.offsetHeight / 2);
              intro.from(
                px,
                {
                  x: dx,
                  y: dy,
                  scale: 0.15,
                  rotation: gsap.utils.random(-140, 140),
                  opacity: 0,
                  filter: "blur(10px)",
                  duration: 1.2,
                  ease: "expo.out",
                  clearProps: "filter",
                },
                0.32 + i * 0.035,
              );
            });

          intro
            .from(
              ".hero-glow:not(.is-hot)",
              { opacity: 0, scale: 0.4, duration: 1, ease: "power3.out" },
              0.2,
            )
            .from(
              "[data-in]",
              {
                y: 34,
                opacity: 0,
                duration: 0.7,
                stagger: 0.07,
                ease: "power3.out",
              },
              0.6,
            );

          // ---------- 2. The living portal ----------
          const stopWarp = startWarp(
            hero.querySelector<HTMLCanvasElement>(".hero-warp")!,
            () => visible && !pausedRef.current,
          );

          // ---------- 3. Idle float, glow pulse and sheen ----------
          gsap.utils.toArray<HTMLElement>(".hero-bob").forEach((el) => {
            const d = el.dataset;
            loops.push(
              gsap.to(el, {
                y: -Number(d.amp),
                rotation: Number(d.rot),
                duration: Number(d.dur) / 2,
                delay: Number(d.delay),
                ease: "sine.inOut",
                yoyo: true,
                repeat: -1,
              }),
            );
          });
          loops.push(
            gsap.to(".hero-glow:not(.is-hot)", {
              opacity: 1,
              scale: 1.08,
              duration: 2,
              ease: "sine.inOut",
              yoyo: true,
              repeat: -1,
              delay: 1.2,
            }),
          );
          loops.push(
            gsap.fromTo(
              ".hero-sheen i",
              { xPercent: 0 },
              {
                xPercent: 560,
                duration: 1.3,
                ease: "power2.inOut",
                repeat: -1,
                repeatDelay: 4,
                delay: 1.8,
              },
            ),
          );

          // ---------- 4. Scroll: the controller pushes toward you, everything else scatters, the wall fades ----------
          const sw = () => stage.offsetWidth;
          const outward = (el: HTMLElement, k: number) => {
            const x = ((el.offsetLeft + el.offsetWidth / 2) / sw()) * 100 - CX;
            const y =
              ((el.offsetTop + el.offsetHeight / 2) / stage.offsetHeight) *
                100 -
              CY;
            const len = Math.hypot(x, y) || 1;
            return { x: (x / len) * sw() * k, y: (y / len) * sw() * k * 0.7 };
          };
          const others = layers.filter(
            (l) => l.el !== ctrl && !l.el.classList.contains("hero-glow"),
          );
          const tl = gsap.timeline({
            scrollTrigger: mobile
              ? {
                  trigger: ".hero-scene",
                  start: "top 85%",
                  end: "bottom top",
                  scrub: 0.6,
                  invalidateOnRefresh: true,
                }
              : {
                  trigger: hero,
                  start: "top top",
                  end: "bottom top",
                  scrub: 0.6,
                  invalidateOnRefresh: true,
                },
          });
          if (mobile) {
            others.forEach((l) =>
              tl.fromTo(
                l.el,
                { y: () => l.d * 3 },
                { y: () => -l.d * 1.5, ease: "none", duration: 0.55 },
                0,
              ),
            );
          } else {
            tl.to(
              ".hero-copy",
              { y: -90, opacity: 0, ease: "power1.in", duration: 0.5 },
              0,
            ).to(".hero-foot", { opacity: 0, duration: 0.25 }, 0);
          }
          const t0 = mobile ? 0.5 : 0;
          const k = mobile ? 0.3 : 0.45;
          tl.to(
            ".hero-wall",
            {
              scale: 1.14,
              yPercent: 5,
              opacity: 0,
              ease: "power1.in",
              duration: 0.9,
            },
            t0,
          )
            .to(
              ".hero-warp",
              { scale: 1.6, opacity: 0, ease: "power1.in", duration: 0.8 },
              t0,
            )
            .to(
              ctrl,
              {
                scale: mobile ? 1.2 : 1.45,
                y: () => sw() * 0.03,
                ease: "power1.in",
                duration: 0.85,
              },
              t0,
            )
            .to(ctrl, { opacity: 0, duration: 0.2 }, t0 + 0.75)
            .to(
              ".hero-glow",
              { scale: 1.8, opacity: 0, ease: "power1.in", duration: 0.8 },
              t0,
            );
          others.forEach((l) =>
            tl.to(
              l.el,
              {
                x: () => outward(l.el, k + l.d * 0.012).x,
                y: () => `+=${outward(l.el, k + l.d * 0.012).y}`,
                rotation: gsap.utils.random(-40, 40, 1),
                opacity: 0,
                ease: "power2.in",
                duration: 0.8,
              },
              t0,
            ),
          );

          // ---------- Pause when off screen or when someone presses Pause ----------
          const sync = () =>
            loops.forEach((t) =>
              pausedRef.current || !visible ? t.pause() : t.resume(),
            );
          syncRef.current = sync;
          const observer = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            sync();
          });
          observer.observe(hero);
          setCanPause(true);

          return () => {
            stopWarp();
            observer.disconnect();
            setCanPause(false);
            syncRef.current = () => {};
            if (onMove) hero.removeEventListener("pointermove", onMove);
            if (onLeave) hero.removeEventListener("pointerleave", onLeave);
          };
        },
      );
    },
    { scope: root },
  );

  const scrollToShop = () =>
    document
      .getElementById("cats-title")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <section ref={root} className="hero" aria-labelledby="hero-title">
      <div className="hero-copy">
        <p className="hero-eyebrow" data-in>
          PLAY WITHOUT LIMITS.
        </p>
        <h1 id="hero-title" className="hero-title">
          <span data-in>Go big.</span>
          <span className="hero-two" data-text="Or go home." data-in>
            Or go home.
          </span>
        </h1>
        <p className="hero-sub" data-in>
          Gear up for whatever you have planned. From consoles to accessories,
          and more.
        </p>
        <Link
          to="/shop"
          data-in
          className="inline-flex h-16 items-center gap-3 rounded-full bg-sky px-10 text-lg font-bold tracking-wide text-navy shadow-lift transition hover:-translate-y-0.5"
        >
          SHOP GAMING GEAR <ArrowRight size={22} />
        </Link>
      </div>

      <div className="hero-scene">
        <div className="hero-stage">
          <div className="hero-layer hero-wall" aria-hidden="true">
            <img
              src="/hero/wall.webp"
              alt=""
              width={1376}
              height={768}
              fetchPriority="high"
            />
          </div>
          <div className="hero-layer hero-glow" data-d="5" aria-hidden="true" />
          <div
            className="hero-layer hero-glow is-hot"
            data-d="5"
            aria-hidden="true"
          />
          <canvas className="hero-layer hero-warp" aria-hidden="true" />
          <div className="hero-flash" aria-hidden="true" />

          {PRODUCTS.map((p) => (
            <Link
              key={p.key}
              to={p.to}
              data-d={p.d}
              onClick={onProductClick(p.key)}
              aria-label={`Shop ${p.label.toLowerCase()}`}
              className={`hero-layer hero-prod hero-${p.key} ${openKey === p.key ? "is-open" : ""}`}
            >
              <div className="hero-px">
                <div className="hero-bob" {...bobData(p.bob)}>
                  <img
                    src={`/hero/${p.img}.webp`}
                    alt=""
                    width={p.w}
                    height={p.h}
                  />
                  {p.sheen && (
                    <span className="hero-sheen" aria-hidden="true">
                      <i />
                    </span>
                  )}
                  <span className="hero-chip" aria-hidden="true">
                    {p.label} →
                  </span>
                </div>
              </div>
            </Link>
          ))}

          {SYMBOLS.map((s) => (
            <div
              key={s.key}
              className={`hero-layer hero-sym hero-${s.key}`}
              data-d={s.d}
              aria-hidden="true"
            >
              <div className="hero-px">
                <div className="hero-bob" {...bobData(s.bob)}>
                  <svg viewBox="0 0 100 100">{s.svg}</svg>
                </div>
              </div>
            </div>
          ))}

          {SHARDS.map((s) => (
            <div
              key={s.key}
              className={`hero-layer hero-shard hero-${s.key}`}
              data-d={s.d}
              aria-hidden="true"
            >
              <div className="hero-px">
                <div className="hero-bob" {...bobData(s.bob)} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="hero-foot">
        <ul className="hero-trust" data-in>
          {TRUST.map(({ icon: Icon, lines }) => (
            <li key={lines[0]}>
              <Icon size={26} strokeWidth={1.8} aria-hidden="true" />
              <span>
                {lines[0]}
                <br />
                {lines[1]}
              </span>
            </li>
          ))}
        </ul>
        <div className="hero-side">
          {canPause && (
            <button
              type="button"
              className="hero-pause"
              aria-pressed={paused}
              onClick={togglePause}
            >
              {paused ? "Play motion" : "Pause motion"}
            </button>
          )}
          <button type="button" className="hero-scroll" onClick={scrollToShop}>
            SCROLL TO EXPLORE{" "}
            <i>
              <ArrowDown size={18} />
            </i>
          </button>
        </div>
      </div>
    </section>
  );
}
