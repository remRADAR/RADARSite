"use client";

import { ReactNode } from "react";
import { useInViewReveal } from "@/lib/useInViewReveal";
import { DURATION, REVEAL, STAGGER } from "@/lib/motion";
import { cn } from "@/lib/utils";

type RevealProps = {
  children: ReactNode;
  className?: string;
  as?: "div" | "section" | "article" | "li" | "ul";
  /** Vertical travel in px. */
  y?: number;
  /** Starting scale (1 = none). */
  scale?: number;
  duration?: number;
  delay?: number;
  /** Stagger direct children instead of the wrapper as one unit. */
  stagger?: number;
  /** Selector for staggered children (defaults to direct children). */
  childSelector?: string;
};

/**
 * Generic element reveal — fade-and-rise, scale-and-fade, or a staggered
 * sequence of children. One-time entrance (never replays on ordinary scroll)
 * and reduced-motion safe.
 */
export function Reveal({
  children,
  className,
  as = "div",
  y = REVEAL.distance,
  scale,
  duration = DURATION.base,
  delay = 0,
  stagger,
  childSelector,
}: RevealProps) {
  const ref = useInViewReveal<HTMLDivElement>({
    y,
    scale,
    duration,
    delay,
    stagger,
    childSelector,
  });
  const Tag = as as "div";

  return (
    <Tag ref={ref} className={className}>
      {children}
    </Tag>
  );
}

type StaggerRevealProps = {
  children: ReactNode;
  className?: string;
  as?: "div" | "section" | "ul";
  /** Selector for the children to stagger. */
  childSelector?: string;
  stagger?: number;
  y?: number;
};

/**
 * Sequential card / list entrance. Staggers the matched children in order.
 */
export function StaggerReveal({
  children,
  className,
  as = "div",
  childSelector,
  stagger = STAGGER.card,
  y = REVEAL.distance,
}: StaggerRevealProps) {
  const ref = useInViewReveal<HTMLDivElement>({ y, stagger, childSelector });
  const Tag = as as "div";

  return (
    <Tag ref={ref} className={cn(className)}>
      {children}
    </Tag>
  );
}
