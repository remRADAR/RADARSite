"use client";

import { ReactNode, useMemo } from "react";
import { useTextReveal } from "@/lib/useTextReveal";
import { STAGGER } from "@/lib/motion";
import { cn } from "@/lib/utils";

type TextRevealProps = {
  /** The text to reveal. Plain strings are tokenised; nodes are passed through. */
  text: string;
  /** Split on words (default) or treat each provided line as a unit. */
  mode?: "words" | "lines";
  /** Element to render. */
  as?: "h1" | "h2" | "h3" | "h4" | "p" | "span" | "div";
  className?: string;
  /** Class applied to each clipping wrapper. */
  unitClassName?: string;
  stagger?: number;
  delay?: number;
  /** Play on scroll into view (default) or immediately on mount. */
  trigger?: "scroll" | "mount";
};

/**
 * Clip-mask text reveal.
 *
 * Each word (or line) sits inside an `overflow-hidden` wrapper and rises into
 * place from below the mask — text emerges from a clipping mask rather than
 * fading in, which is the motion language the spec asks for. The rendered text
 * is identical to the input; only the wrapping spans are added.
 */
export function TextReveal({
  text,
  mode = "words",
  as = "span",
  className,
  unitClassName,
  stagger = STAGGER.word,
  delay = 0,
  trigger = "scroll",
}: TextRevealProps) {
  const ref = useTextReveal<HTMLDivElement>({ mode, stagger, delay, trigger });
  const Tag = as as "span";

  const units = useMemo(() => {
    if (mode === "lines") {
      return text.split("\n").filter((line) => line.length > 0);
    }
    return text.split(/(\s+)/).filter((token) => token.trim().length > 0);
  }, [text, mode]);

  return (
    <Tag ref={ref} className={className}>
      {units.map((unit, index) => (
        <span
          key={`${unit}-${index}`}
          className={cn("inline-block overflow-hidden align-bottom", unitClassName)}
        >
          <span data-text-unit className="inline-block will-change-transform">
            {unit}
            {mode === "words" && index < units.length - 1 ? "\u00A0" : null}
          </span>
        </span>
      ))}
    </Tag>
  );
}

type LineRevealProps = {
  lines: ReactNode[];
  as?: "h1" | "h2" | "h3" | "h4" | "p" | "div";
  className?: string;
  lineClassName?: string;
  stagger?: number;
  delay?: number;
  trigger?: "scroll" | "mount";
};

/**
 * Line-by-line clip-mask reveal for editorial headings. Each supplied line is
 * wrapped in its own clipping mask and rises in sequence.
 */
export function LineReveal({
  lines,
  as = "div",
  className,
  lineClassName,
  stagger = STAGGER.line,
  delay = 0,
  trigger = "scroll",
}: LineRevealProps) {
  const ref = useTextReveal<HTMLDivElement>({ mode: "lines", stagger, delay, trigger });
  const Tag = as as "div";

  return (
    <Tag ref={ref} className={className}>
      {lines.map((line, index) => (
        <span key={index} className={cn("block overflow-hidden", lineClassName)}>
          <span data-text-unit className="block will-change-transform">
            {line}
          </span>
        </span>
      ))}
    </Tag>
  );
}
