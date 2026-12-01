"use client";

import { useInViewReveal } from "@/lib/useInViewReveal";
import { DURATION, EASE, REVEAL } from "@/lib/motion";

type RevealOptions = {
  y?: number;
  duration?: number;
  delay?: number;
  ease?: string;
  start?: string;
};

/**
 * Fade/rise-on-scroll reveal shared by FadeIn and SlideUp.
 *
 * Thin, backwards-compatible wrapper over the shared `useInViewReveal` engine
 * so there is exactly one reveal implementation on the site. Respects
 * prefers-reduced-motion and plays once (never replays on ordinary scroll).
 */
export function useScrollReveal<T extends HTMLElement>(opts: RevealOptions = {}) {
  const { y, duration, delay, ease, start } = opts;
  return useInViewReveal<T>({
    y: y ?? REVEAL.distance,
    duration: duration ?? DURATION.base,
    delay,
    ease: ease ?? EASE.out,
    start: start ?? REVEAL.start,
  });
}
