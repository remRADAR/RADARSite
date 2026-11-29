"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { EASE, DURATION, REVEAL } from "@/lib/motion";

type InViewRevealOptions = {
  /** Vertical travel in px (positive = rises from below). */
  y?: number;
  /** Horizontal travel in px. */
  x?: number;
  /** Starting scale (1 = no scale). */
  scale?: number;
  /** Starting opacity. */
  opacity?: number;
  duration?: number;
  delay?: number;
  ease?: string;
  /** ScrollTrigger start position. */
  start?: string;
  /** Stagger direct children instead of animating the wrapper as one unit. */
  stagger?: number;
  /** Selector for the elements to stagger (defaults to direct children). */
  childSelector?: string;
};

/**
 * One-time, in-view entrance reveal.
 *
 * Uses GSAP ScrollTrigger with `toggleActions: "play none none none"` so an
 * element animates in exactly once and never replays during ordinary
 * scrolling — the behaviour the motion spec asks for. Under reduced motion the
 * element is simply placed in its final state.
 *
 * This is the shared engine behind FadeIn, SlideUp and the Reveal component.
 */
export function useInViewReveal<T extends HTMLElement>(opts: InViewRevealOptions = {}) {
  const ref = useRef<T>(null);
  const {
    y = REVEAL.distance,
    x = 0,
    scale,
    opacity = 0,
    duration = DURATION.base,
    delay = 0,
    ease = EASE.out,
    start = REVEAL.start,
    stagger,
    childSelector,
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
          gsap.set(el, { opacity: 1, x: 0, y: 0, scale: 1, clearProps: "transform" });
          return;
        }

        const targets =
          stagger != null
            ? childSelector
              ? el.querySelectorAll(childSelector)
              : el.children
            : el;

        gsap.fromTo(
          targets,
          { opacity, x, y, ...(scale != null ? { scale } : {}) },
          {
            opacity: 1,
            x: 0,
            y: 0,
            ...(scale != null ? { scale: 1 } : {}),
            duration,
            delay,
            ease,
            ...(stagger != null ? { stagger } : {}),
            scrollTrigger: {
              trigger: el,
              start,
              toggleActions: REVEAL.toggleActions,
            },
          }
        );
      }
    );

    return () => mm.revert();
  }, [y, x, scale, opacity, duration, delay, ease, start, stagger, childSelector]);

  return ref;
}
