"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

type ScrollProgressOptions = {
  /** Called with progress 0 → 1 as the element crosses the viewport. */
  onProgress: (progress: number) => void;
  start?: string;
  end?: string;
  scrub?: boolean | number;
};

/**
 * Scroll-progress tracker for continuous, scroll-linked effects.
 *
 * Unlike the one-time entrance reveals, this fires on every scroll frame while
 * the element is in range — use it for effects that must track the scroll
 * position (image translation, ghost typography, progress bars). The callback
 * is stored in a ref so changing it never re-creates the ScrollTrigger.
 */
export function useScrollProgress<T extends HTMLElement>(opts: ScrollProgressOptions) {
  const ref = useRef<T>(null);
  const cbRef = useRef(opts.onProgress);
  const { start = "top bottom", end = "bottom top", scrub = true } = opts;

  useEffect(() => {
    cbRef.current = opts.onProgress;
  }, [opts.onProgress]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const mm = gsap.matchMedia();

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const trigger = ScrollTrigger.create({
        trigger: el,
        start,
        end,
        scrub,
        onUpdate: (self) => cbRef.current(self.progress),
      });
      return () => trigger.kill();
    });

    return () => mm.revert();
  }, [start, end, scrub]);

  return ref;
}
