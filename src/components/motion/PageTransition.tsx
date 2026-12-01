"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

/**
 * LogoPreloader (https://framer.com/m/LogoPreloader-LQx6.js@GZIcrs0EE9lUY3jQTNPV)
 * reimplemented without the Framer runtime: the mark rises in, holds for a
 * beat, then lifts out while the field fades, and the overlay unmounts.
 *
 * Enhanced legibility: the overlay paints a solid opaque field from the first
 * frame, the mark is set large, and the loading line reads "ALWAYS…." at
 * display size so the state is unmistakable on a phone as well as a monitor.
 *
 * The overlay is pointer-events-none from the first paint so it can never
 * trap the page; the fail-safe timer removes it even if a transition stalls.
 */
const HOLD_MS = 2200;
const EXIT_MS = 700;
const EASE = "cubic-bezier(.7,.2,.2,1)";

export function PageTransition({ children }: { children: React.ReactNode }) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const overlay = overlayRef.current;
    const mark = markRef.current;
    if (!overlay || !mark) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      overlay.style.display = "none";
      return;
    }

    // Rise in on the next frame so the transition starts from the closed state.
    const raf = requestAnimationFrame(() => {
      mark.style.transform = "translateY(0)";
      mark.style.opacity = "1";
    });

    const exit = window.setTimeout(() => {
      mark.style.transform = "translateY(-80px)";
      mark.style.opacity = "0";
      overlay.style.opacity = "0";
    }, HOLD_MS);

    const done = window.setTimeout(() => {
      overlay.style.display = "none";
    }, HOLD_MS + EXIT_MS);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(exit);
      window.clearTimeout(done);
    };
  }, []);

  return (
    <>
      <div
        ref={overlayRef}
        role="status"
        aria-label="Loading"
        className="pointer-events-none fixed inset-0 z-[9999] flex items-center justify-center bg-ink"
        style={{ transition: `opacity ${EXIT_MS}ms ${EASE}` }}
      >
        <div
          ref={markRef}
          className="flex flex-col items-center gap-6"
          style={{
            transform: "translateY(80px)",
            opacity: 0,
            transition: `transform 700ms ${EASE}, opacity 700ms ${EASE}`,
            willChange: "transform, opacity",
          }}
        >
          <Image
            src="/stayaktiv/stayaktiv-mark.webp"
            alt=""
            aria-hidden="true"
            width={418}
            height={445}
            priority
            className="h-auto w-[clamp(11rem,38vw,18rem)] object-contain"
          />
          <span className="display text-[clamp(2rem,8vw,3.75rem)] leading-none tracking-[0.02em] text-paper">
            ALWAYS….
          </span>
        </div>
      </div>
      {children}
    </>
  );
}
