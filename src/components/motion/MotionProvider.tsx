"use client";

import { createContext, useContext, useMemo } from "react";
import { MOTION, type MotionConfig } from "@/lib/motion";
import { useCoarsePointer, useReducedMotion } from "@/lib/useReducedMotion";

type MotionContextValue = {
  /** The central motion configuration (durations, easings, springs, …). */
  config: MotionConfig;
  /** True when the user has requested reduced motion. */
  reducedMotion: boolean;
  /** True on touch-first devices (no hover). */
  coarsePointer: boolean;
  /** Convenience: motion should be suppressed entirely. */
  still: boolean;
};

const MotionContext = createContext<MotionContextValue>({
  config: MOTION,
  reducedMotion: false,
  coarsePointer: false,
  still: false,
});

export const useMotion = () => useContext(MotionContext);

/**
 * Provides the central motion configuration and the live reduced-motion /
 * pointer state to the tree. Purely a context wrapper — it renders no DOM and
 * changes no layout, so it is safe to mount around the whole marketing shell.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  const reducedMotion = useReducedMotion();
  const coarsePointer = useCoarsePointer();

  const value = useMemo<MotionContextValue>(
    () => ({
      config: MOTION,
      reducedMotion,
      coarsePointer,
      still: reducedMotion,
    }),
    [reducedMotion, coarsePointer]
  );

  return <MotionContext.Provider value={value}>{children}</MotionContext.Provider>;
}
