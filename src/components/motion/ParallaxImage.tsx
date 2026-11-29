"use client";

import { ReactNode } from "react";
import { useParallax } from "@/lib/useParallax";
import { PARALLAX } from "@/lib/motion";
import { cn } from "@/lib/utils";

type ParallaxImageProps = {
  children: ReactNode;
  className?: string;
  /** Half-range travel in yPercent (see useParallax). */
  strength?: number;
  /** Optional horizontal drift for oversized layers. */
  xStrength?: number;
  /** Extra scale on the moving layer so its edges never become exposed. */
  overscan?: number;
};

/**
 * Layered parallax image.
 *
 * The moving layer is deliberately oversized (130% height by default, plus a
 * configurable scale) and offset so that as it travels it never reveals an
 * exposed edge inside the clipping parent. The travel itself is driven by the
 * shared `useParallax` engine, so every parallax section on the site moves on
 * the same curve and the same reduced-motion rules.
 */
export function ParallaxImage({
  children,
  className,
  strength = PARALLAX.base,
  xStrength = 0,
  overscan = 1.06,
}: ParallaxImageProps) {
  const innerRef = useParallax<HTMLDivElement>({ strength, xStrength });

  return (
    <div className={cn("relative overflow-hidden", className)}>
      <div
        ref={innerRef}
        className="absolute inset-x-0 -top-[15%] h-[130%] will-change-transform"
        style={{ transform: `scale(${overscan})` }}
      >
        {children}
      </div>
    </div>
  );
}
