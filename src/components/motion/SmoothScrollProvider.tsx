"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);
// Composite transforms on the GPU so scrubbed/parallax elements don't repaint.
gsap.config({ force3D: true });

/**
 * Lenis-style smooth scrolling, driven from GSAP's single ticker.
 *
 * Refinements over the previous implementation:
 * - Anchor navigation is handled by Lenis itself (`anchors`), so in-page links
 *   glide instead of jumping, and the sticky-header offset is respected.
 * - ScrollTrigger is refreshed on resize so scroll-linked effects stay in sync
 *   after a viewport change.
 * - The reduced-motion check is re-evaluated on change: if the user turns
 *   reduced motion on mid-session, smooth scrolling is torn down immediately.
 * - Overlay/modal scroll lock is honoured through the existing
 *   `radar:menu-scroll-lock` event and the `data-motion-menu-open` flag.
 */
export function SmoothScrollProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lenis: Lenis | null = null;
    let onTick: ((time: number) => void) | null = null;

    const onMenuScrollLock = (event: Event) => {
      if (!lenis) return;
      if ((event as CustomEvent<boolean>).detail) lenis.stop();
      else lenis.start();
    };

    const onResize = () => ScrollTrigger.refresh();

    const start = () => {
      if (lenis) return;
      lenis = new Lenis({
        // autoRaf:false is critical — we drive Lenis from GSAP's single ticker
        // below. Left on (the default), Lenis also runs its own rAF loop and the
        // scroll gets stepped twice per frame, which is what made it feel uneven.
        autoRaf: false,
        lerp: 0.12,
        smoothWheel: true,
        wheelMultiplier: 1,
        touchMultiplier: 1.6,
        // In-page anchor links glide to their target instead of hard-jumping.
        anchors: { offset: -80 },
      });

      lenis.on("scroll", ScrollTrigger.update);

      window.addEventListener("radar:menu-scroll-lock", onMenuScrollLock);
      if (document.documentElement.dataset.motionMenuOpen === "true") lenis.stop();

      onTick = (time: number) => {
        lenis?.raf(time * 1000);
      };
      gsap.ticker.add(onTick);
      // Avoid a large catch-up burst after a hidden/minimized tab resumes.
      // Lenis remains on one GSAP ticker, so scroll work stays frame-coalesced.
      gsap.ticker.lagSmoothing(1000, 16);

      window.addEventListener("resize", onResize);
      ScrollTrigger.refresh();
    };

    const stop = () => {
      if (!lenis) return;
      window.removeEventListener("radar:menu-scroll-lock", onMenuScrollLock);
      window.removeEventListener("resize", onResize);
      if (onTick) gsap.ticker.remove(onTick);
      onTick = null;
      lenis.destroy();
      lenis = null;
    };

    const sync = () => {
      if (mq.matches) stop();
      else start();
    };

    sync();
    mq.addEventListener("change", sync);

    return () => {
      mq.removeEventListener("change", sync);
      stop();
    };
  }, []);

  return <>{children}</>;
}
