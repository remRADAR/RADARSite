"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { SPRING } from "@/lib/motion";

type HoverMotionOptions = {
  /** Scale applied while hovered (1 = none). */
  scale?: number;
  /** Vertical lift in px while hovered. */
  lift?: number;
  /** Spring preset for the transition. */
  preset?: keyof typeof SPRING;
  /** Also animate a descendant selector (e.g. an image inside a card). */
  targetSelector?: string;
  /** Scale applied to the descendant target while hovered. */
  targetScale?: number;
};

/**
 * Hover motion for cards, buttons and media.
 *
 * Applies a spring-driven scale/lift on pointer enter and reverses it on
 * leave. Automatically no-ops on touch devices and under reduced motion, so
 * hover-only effects never fire where they cannot be perceived.
 */
export function useHoverMotion<T extends HTMLElement>(opts: HoverMotionOptions = {}) {
  const ref = useRef<T>(null);
  const {
    scale = 1.02,
    lift = 0,
    preset = "soft",
    targetSelector,
    targetScale = 1.04,
  } = opts;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    if (reduce || coarse) return;

    const config = SPRING[preset];
    const target = targetSelector ? el.querySelector<HTMLElement>(targetSelector) : null;

    const enter = () => {
      gsap.to(el, { scale, y: -lift, duration: config.duration, ease: config.ease, overwrite: "auto" });
      if (target) {
        gsap.to(target, { scale: targetScale, duration: config.duration, ease: config.ease, overwrite: "auto" });
      }
    };
    const leave = () => {
      gsap.to(el, { scale: 1, y: 0, duration: config.duration, ease: config.ease, overwrite: "auto" });
      if (target) {
        gsap.to(target, { scale: 1, duration: config.duration, ease: config.ease, overwrite: "auto" });
      }
    };

    el.addEventListener("mouseenter", enter);
    el.addEventListener("mouseleave", leave);
    return () => {
      el.removeEventListener("mouseenter", enter);
      el.removeEventListener("mouseleave", leave);
    };
  }, [scale, lift, preset, targetSelector, targetScale]);

  return ref;
}
