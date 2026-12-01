"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

/**
 * LogoPreloader (https://framer.com/m/LogoPreloader-LQx6.js@GZIcrs0EE9lUY3jQTNPV)
 * reimplemented without the Framer runtime: the mark rises in, holds for a
 * beat, then lifts out while the field fades, and the overlay unmounts.
 *
 * The overlay is pointer-events-none from the first paint so it can never
 * trap the page; the fail-safe timer removes it even if a transition stalls.
 */
const HOLD_MS = 1600;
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
        className="pointer-events-none fixed inset-0 z-[9999] flex items-center justify-center bg-background"
        style={{ transition: `opacity ${EXIT_MS}ms ${EASE}` }}
      >
        <div
          ref={markRef}
          className="flex flex-col items-center gap-5"
          style={{
            transform: "translateY(80px)",
            opacity: 0,
            transition: `transform 700ms ${EASE}, opacity 700ms ${EASE}`,
            willChange: "transform, opacity",
          }}
        >
          <Image
            src="/stayaktiv/stayaktiv-mark.webp"
            alt="stayAKTiV"
            width={418}
            height={445}
            priority
            className="h-auto w-[clamp(8rem,26vw,12rem)] object-contain"
          />
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.42em] text-foreground/55">
            Loading
          </span>
        </div>
      </div>
      {children}
    </>
  );
}
