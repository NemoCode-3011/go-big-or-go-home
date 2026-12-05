import { useEffect, useRef, useState } from 'react';

// Tells you whether an element is on screen. With once: true it stops watching after the
// first time it appears, which suits "play an animation once" effects.
export function useInView<T extends Element>({ threshold = 0.25, once = false } = {}) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting && once) observer.disconnect();
      },
      { threshold },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold, once]);

  return { ref, inView };
}