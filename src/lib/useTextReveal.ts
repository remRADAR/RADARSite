"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { EASE, DURATION, STAGGER } from "@/lib/motion";

gsap.registerPlugin(ScrollTrigger);

type TextRevealOptions = {
  /** "words" splits on whitespace, "lines" treats each child as a line. */
  mode?: "words" | "lines";
  /** Stagger between units (seconds). */
  stagger?: number;
  duration?: number;
  delay?: number;
  ease?: string;
  /** Play on scroll into view (default) or immediately on mount. */
  trigger?: "scroll" | "mount";
  start?: string;
};

/**
 * Clip-mask text reveal.
 *
 * Text emerges from an overflow-hidden mask via a translateY wipe rather than
 * simply fading — the motion language the spec calls for. Words are wrapped in
 * inline-block spans inside a clipping wrapper; lines are expected to already
 * be block children of the returned element.
 *
 * The original text is preserved verbatim (only whitespace is tokenised), so
 * content, copy and semantics are untouched.
 */
export function useTextReveal<T extends HTMLElement>(opts: TextRevealOptions = {}) {
  const ref = useRef<T>(null);
  const {
    mode = "words",
    stagger = STAGGER.word,
    duration = DURATION.slow,
    delay = 0,
    ease = EASE.slam,
    trigger = "scroll",
    start = "top 85%",
  } = opts;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const mm = gsap.matchMedia();

    mm.add(
      {
        reduced: "(prefers-reduced-motion: reduce)",
        full: "(prefers-reduced-motion: no-preference)",
      },
      (context) => {
        const { reduced } = context.conditions as { reduced: boolean };

        if (reduced) {
          gsap.set(el, { opacity: 1, clearProps: "transform" });
          el.querySelectorAll<HTMLElement>("[data-text-unit]").forEach((unit) => {
            gsap.set(unit, { yPercent: 0, opacity: 1, clearProps: "transform" });
          });
          return;
        }

        const units = el.querySelectorAll<HTMLElement>("[data-text-unit]");
        if (units.length === 0) return;

        const anim = gsap.fromTo(
          units,
          { yPercent: 110, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration,
            delay,
            ease,
            stagger,
            ...(trigger === "scroll"
              ? {
                  scrollTrigger: {
                    trigger: el,
                    start,
                    toggleActions: "play none none none",
                  },
                }
              : {}),
          }
        );

        return () => anim.kill();
      }
    );

    return () => mm.revert();
  }, [mode, stagger, duration, delay, ease, trigger, start]);

  return ref;
}
