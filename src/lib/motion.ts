/**
 * Centralized motion tokens and configuration.
 *
 * Every GSAP timeline, CSS transition and motion primitive on the site reads
 * from this one module so the whole experience behaves as a single system:
 * hard brutalist visuals, but buttery, deliberate motion underneath.
 *
 * Nothing here changes the brand, content, typography or layout — it only
 * centralises *how* things move. Durations, staggers, spring configs, easings,
 * parallax intensity, breakpoint behaviour and reduced-motion settings all
 * live here so no page duplicates animation logic.
 */

/* ------------------------------------------------------------------ *
 * Easings
 * ------------------------------------------------------------------ */

export const EASE = {
  /** Decisive "slam" settle — expo-out, for headline/word reveals. */
  slam: "expo.out",
  out: "power3.out",
  inOut: "power2.inOut",
  soft: "power1.out",
  /** Long, cinematic settle for hero-scale entrances. */
  cinematic: "expo.out",
  /** Symmetric in-out for curtain / mask wipes. */
  curtain: "power3.inOut",
} as const;

/** Matches --ease-out in globals.css, for raw CSS/Tailwind transitions. */
export const CSS_EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
export const CSS_EASE_SLAM = "cubic-bezier(0.16, 1, 0.3, 1)";
export const CSS_EASE_IN_OUT = "cubic-bezier(0.76, 0, 0.24, 1)";

/* ------------------------------------------------------------------ *
 * Durations (seconds — GSAP native unit)
 * ------------------------------------------------------------------ */

export const DURATION = {
  fast: 0.4,
  base: 0.6,
  slow: 0.9,
  cinematic: 1.1,
  /** Hero-scale, once-per-page entrances. */
  epic: 1.4,
} as const;

/* ------------------------------------------------------------------ *
 * Stagger intervals (seconds)
 * ------------------------------------------------------------------ */

export const STAGGER = {
  /** Tight word-by-word cadence for headline reveals. */
  word: 0.055,
  /** Line-by-line cadence for editorial headings. */
  line: 0.1,
  /** Sequential card / list entrances. */
  card: 0.08,
  /** Supporting content trailing a headline. */
  support: 0.06,
} as const;

/* ------------------------------------------------------------------ *
 * Spring configurations (tension / friction style, expressed as GSAP
 * elastic/back eases so we add no animation dependency).
 * ------------------------------------------------------------------ */

export const SPRING = {
  /** Soft, natural settle — default for interactive elements. */
  soft: { duration: 0.6, ease: "power3.out" },
  /** Snappy, tactile — buttons, arrows, small controls. */
  snappy: { duration: 0.45, ease: "back.out(1.6)" },
  /** Magnetic pull with a gentle overshoot. */
  magnetic: { duration: 0.6, ease: "elastic.out(1, 0.4)" },
  /** Very gentle, for large surfaces that must not feel twitchy. */
  gentle: { duration: 0.9, ease: "power2.out" },
} as const;

/* ------------------------------------------------------------------ *
 * Parallax intensity (yPercent travel, half-range)
 * ------------------------------------------------------------------ */

export const PARALLAX = {
  /** Barely-there depth for dense editorial sections. */
  subtle: 6,
  /** Default layered depth. */
  base: 14,
  /** Pronounced depth for full-bleed imagery. */
  deep: 22,
  /** Hero-scale background travel. */
  hero: 30,
} as const;

/* ------------------------------------------------------------------ *
 * Reveal defaults
 * ------------------------------------------------------------------ */

export const REVEAL = {
  /** Default rise distance (px) for fade-and-rise reveals. */
  distance: 24,
  /** Larger travel for headings/titles. */
  headingDistance: 40,
  /** ScrollTrigger start — element enters at 85% of the viewport. */
  start: "top 85%",
  /** One-time entrance: never replays during ordinary scrolling. */
  toggleActions: "play none none none",
} as const;

/* ------------------------------------------------------------------ *
 * Breakpoints (px) — mirrors Tailwind's default scale so JS and CSS agree.
 * ------------------------------------------------------------------ */

export const BREAKPOINT = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
} as const;

/* ------------------------------------------------------------------ *
 * Reduced-motion behaviour
 * ------------------------------------------------------------------ */

export const REDUCED_MOTION = {
  /** When reduced motion is requested, reveals resolve instantly. */
  duration: 0,
  /** Parallax and continuous scroll effects are disabled entirely. */
  parallax: 0,
} as const;

/* ------------------------------------------------------------------ *
 * Aggregate config — the single object a MotionProvider exposes.
 * ------------------------------------------------------------------ */

export const MOTION = {
  ease: EASE,
  duration: DURATION,
  stagger: STAGGER,
  spring: SPRING,
  parallax: PARALLAX,
  reveal: REVEAL,
  breakpoint: BREAKPOINT,
  reducedMotion: REDUCED_MOTION,
} as const;

export type MotionConfig = typeof MOTION;

/* ------------------------------------------------------------------ *
 * Helpers
 * ------------------------------------------------------------------ */

export function prefersReducedMotion() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** True when the device has no fine pointer (touch-first). */
export function isCoarsePointer() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(pointer: coarse)").matches;
}

/**
 * Scale a motion value by the active breakpoint so mobile gets a calmer,
 * cheaper version of the same effect. Returns the value unchanged on the
 * server and on desktop.
 */
export function responsiveScale(value: number, width?: number) {
  const w = width ?? (typeof window === "undefined" ? BREAKPOINT.lg : window.innerWidth);
  if (w < BREAKPOINT.md) return value * 0.6;
  if (w < BREAKPOINT.lg) return value * 0.8;
  return value;
}
