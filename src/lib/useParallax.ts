"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { PARALLAX, responsiveScale } from "@/lib/motion";

gsap.registerPlugin(ScrollTrigger);

type ParallaxOptions = {
  /**
   * Half-range travel in yPercent. The layer moves from -strength to +strength
   * across the scroll span, so the total travel is 2 × strength.
   */
  strength?: number;
  /** Optional horizontal travel in xPercent (for oversized typography). */
  xStrength?: number;
  /** ScrollTrigger start. */
  start?: string;
  /** ScrollTrigger end. */
  end?: string;
  /** Scrub smoothing (true = direct link, number = seconds of catch-up). */
  scrub?: boolean | number;
  /** Scale the effect down on smaller viewports. */
  responsive?: boolean;
};

/**
 * Reusable layered-parallax engine.
 *
 * Attach the returned ref to the *moving* layer. The layer should be oversized
 * relative to its clipping parent (see ParallaxImage) so its edges never become
 * exposed as it travels. Under reduced motion the layer is left static.
 *
 * One implementation, used by every parallax section — no per-section
 * hardcoding.
 */
export function useParallax<T extends HTMLElement>(opts: ParallaxOptions = {}) {
  const ref = useRef<T>(null);
  const { strength = PARALLAX.base, xStrength = 0, start = "top bottom", end = "bottom top", scrub = true, responsive = true } = opts;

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
          gsap.set(el, { yPercent: 0, xPercent: 0, clearProps: "transform" });
          return;
        }

        const travel = responsive ? responsiveScale(strength) : strength;
        const xTravel = responsive ? responsiveScale(xStrength) : xStrength;

        gsap.fromTo(
          el,
          { yPercent: -travel, xPercent: xTravel ? -xTravel : 0 },
          {
            yPercent: travel,
            xPercent: xTravel ? xTravel : 0,
            ease: "none",
            scrollTrigger: {
              trigger: el.parentElement ?? el,
              start,
              end,
              scrub,
            },
          }
        );
      }
    );

    return () => mm.revert();
  }, [strength, xStrength, start, end, scrub, responsive]);

  return ref;
}
