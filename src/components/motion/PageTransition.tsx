"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { EASE, DURATION, STAGGER } from "@/lib/motion";

const WORDMARK = "#stayAKTiV";

/**
 * Framer Reveal Preloader adaptation (https://framer.com/m/Reveal-Preloader-6PIyjJ.js@k1tMg92ADf7ENZsUtzXb).
 * Keeps the letter-by-letter wordmark, underline, and split-curtain reveal,
 * using the site's existing GSAP runtime instead of a remote Framer dependency.
 *
 * Timing now reads from the shared motion tokens (EASE / DURATION / STAGGER) so
 * the page transition settles on the same curve as every other entrance.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const wordmarkRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const overlay = overlayRef.current;
    const wordmark = wordmarkRef.current;
    const content = contentRef.current;
    if (!overlay || !wordmark || !content) return;

    const topCurtain = overlay.querySelector<HTMLElement>("[data-preloader-top]");
    const bottomCurtain = overlay.querySelector<HTMLElement>("[data-preloader-bottom]");
    const letters = overlay.querySelectorAll<HTMLElement>("[data-preloader-letter]");
    const underline = overlay.querySelector<HTMLElement>("[data-preloader-underline]");
    if (!topCurtain || !bottomCurtain || !underline || letters.length === 0) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      gsap.set(overlay, { display: "none" });
      gsap.set(content, { autoAlpha: 1 });
      return;
    }

    // Fail-safe: the overlay must never be able to trap the page. If the
    // timeline has not finished for any reason (a thrown error, a stalled
    // ticker, a background tab), reveal the content and drop the overlay.
    const reveal = () => {
      gsap.set(overlay, { display: "none" });
      gsap.set(content, { autoAlpha: 1 });
    };
    const failSafe = window.setTimeout(reveal, 4000);

    const timeline = gsap.timeline({ onComplete: reveal });
    timeline
      .set(content, { autoAlpha: 0 })
      .fromTo(
        letters,
        { autoAlpha: 0, y: 12 },
        { autoAlpha: 1, y: 0, duration: DURATION.base, ease: EASE.out, stagger: STAGGER.word },
      )
      .fromTo(
        underline,
        { scaleX: 0 },
        { scaleX: 1, duration: DURATION.base, ease: EASE.inOut },
        "-=0.08",
      )
      .to(wordmark, { autoAlpha: 0, duration: DURATION.fast, ease: EASE.inOut }, "+=0.35")
      .to(topCurtain, { yPercent: -100, duration: DURATION.slow, ease: EASE.curtain }, "<")
      .to(bottomCurtain, { yPercent: 100, duration: DURATION.slow, ease: EASE.curtain }, "<")
      .to(content, { autoAlpha: 1, duration: DURATION.fast, ease: EASE.out }, "-=0.28")
      .set(overlay, { display: "none" });

    return () => {
      window.clearTimeout(failSafe);
      timeline.kill();
    };
  }, []);

  return (
    <>
      <div ref={overlayRef} aria-hidden="true" className="fixed inset-0 z-[9999] overflow-hidden">
        <div data-preloader-top className="absolute inset-x-0 top-0 h-1/2 bg-ink" />
        <div data-preloader-bottom className="absolute inset-x-0 bottom-0 h-1/2 bg-ink" />
        <div
          ref={wordmarkRef}
          className="absolute left-1/2 top-1/2 z-10 inline-flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-4 whitespace-nowrap"
        >
          <div className="font-sans text-[clamp(1.5rem,5.5vw,3.75rem)] font-extrabold leading-none tracking-[0.055em] text-paper">
            {Array.from(WORDMARK).map((letter, index) => (
              <span data-preloader-letter key={`${letter}-${index}`} className="inline-block">
                {letter}
              </span>
            ))}
          </div>
          <span data-preloader-underline className="block h-[2px] w-full origin-left bg-flare" />
        </div>
      </div>
      <div ref={contentRef}>{children}</div>
    </>
  );
}
