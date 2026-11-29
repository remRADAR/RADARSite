"use client";

import { ReactNode } from "react";
import { useInViewReveal } from "@/lib/useInViewReveal";
import { DURATION, REVEAL } from "@/lib/motion";

type SlideUpProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
};

/** Larger-travel reveal for headings/titles — same easing system as FadeIn, more presence. */
export function SlideUp({ children, className, delay }: SlideUpProps) {
  const ref = useInViewReveal<HTMLDivElement>({
    y: REVEAL.headingDistance,
    duration: DURATION.slow,
    delay,
  });
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
