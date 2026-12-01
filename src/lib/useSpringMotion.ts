"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { SPRING } from "@/lib/motion";

type SpringMotionOptions = {
  /** Spring preset key from the central config. */
  preset?: keyof typeof SPRING;
  /** Override the settle duration (seconds). */
  duration?: number;
  /** Override the easing. */
  ease?: string;
};

/**
 * Lightweight spring-driven motion utility.
 *
 * Returns a ref plus `to()` / `set()` helpers that animate the element with a
 * configurable spring feel (tension/friction expressed as GSAP eases). Built on
 * GSAP's own ticker — no extra animation dependency, no competing rAF loop.
 *
 * Under reduced motion the helpers jump straight to the target values.
 */
export function useSpringMotion<T extends HTMLElement>(opts: SpringMotionOptions = {}) {
  const ref = useRef<T>(null);
  const { preset = "soft", duration, ease } = opts;

  const config = SPRING[preset];
  const resolvedDuration = duration ?? config.duration;
  const resolvedEase = ease ?? config.ease;

  const to = (vars: gsap.TweenVars) => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      gsap.set(el, vars);
      return;
    }
    gsap.to(el, { ...vars, duration: resolvedDuration, ease: resolvedEase, overwrite: "auto" });
  };

  const set = (vars: gsap.TweenVars) => {
    const el = ref.current;
    if (!el) return;
    gsap.set(el, vars);
  };

  return { ref, to, set };
}

/**
 * Imperative spring helper for elements you already hold a ref to (buttons,
 * arrows, cards). Returns a `springTo` function that respects reduced motion.
 */
export function useSpringTo<T extends HTMLElement>(
  ref: React.RefObject<T | null>,
  opts: SpringMotionOptions = {}
) {
  const { preset = "snappy", duration, ease } = opts;
  const config = SPRING[preset];
  const resolvedDuration = duration ?? config.duration;
  const resolvedEase = ease ?? config.ease;

  const springTo = (vars: gsap.TweenVars) => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      gsap.set(el, vars);
      return;
    }
    gsap.to(el, { ...vars, duration: resolvedDuration, ease: resolvedEase, overwrite: "auto" });
  };

  return springTo;
}

/** Convenience: a quickTo pair for pointer-following springs. */
export function useSpringFollow<T extends HTMLElement>(opts: SpringMotionOptions = {}) {
  const ref = useRef<T>(null);
  const { preset = "magnetic", duration, ease } = opts;
  const config = SPRING[preset];
  const resolvedDuration = duration ?? config.duration;
  const resolvedEase = ease ?? config.ease;

  const xToRef = useRef<((v: number) => void) | null>(null);
  const yToRef = useRef<((v: number) => void) | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    xToRef.current = gsap.quickTo(el, "x", { duration: resolvedDuration, ease: resolvedEase });
    yToRef.current = gsap.quickTo(el, "y", { duration: resolvedDuration, ease: resolvedEase });

    return () => {
      xToRef.current = null;
      yToRef.current = null;
    };
  }, [resolvedDuration, resolvedEase]);

  const moveTo = (x: number, y: number) => {
    xToRef.current?.(x);
    yToRef.current?.(y);
  };

  return { ref, moveTo };
}
