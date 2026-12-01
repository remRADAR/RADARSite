"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/**
 * Reading-progress indicator for long-form editorial pages.
 *
 * A single 2px rule pinned directly under the sticky header that fills as the
 * article is read. It is motion-only: it adds no copy, no colour token and no
 * layout box of its own (it is a fixed, zero-height rail), so the article's
 * typography, spacing and structure are untouched.
 *
 * The fill is driven by a ScrollTrigger on the article element itself, so the
 * bar reaches 100% exactly when the article's last line leaves the viewport.
 * The rail fades out once the article has been scrolled past, so it never
 * floats over the footer or the related-stories block.
 *
 * Under reduced motion the bar is still shown (it is information, not
 * decoration) but it updates without any transition.
 */
export function ArticleScrollProgress({ targetSelector = "article" }: { targetSelector?: string }) {
  const railRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const rail = railRef.current;
    const bar = barRef.current;
    if (!rail || !bar) return;
    const target = document.querySelector<HTMLElement>(targetSelector);
    if (!target) return;

    const mm = gsap.matchMedia();

    mm.add(
      {
        reduced: "(prefers-reduced-motion: reduce)",
        full: "(prefers-reduced-motion: no-preference)",
      },
      (context) => {
        const { reduced } = context.conditions as { reduced: boolean };

        gsap.set(bar, { scaleX: 0, transformOrigin: "left center" });
        gsap.set(rail, { autoAlpha: 0 });

        const trigger = ScrollTrigger.create({
          trigger: target,
          start: "top 20%",
          end: "bottom bottom",
          onUpdate: (self) => {
            gsap.set(bar, { scaleX: self.progress });
          },
          onToggle: (self) => {
            // Visible only while the article is the thing being read.
            gsap.to(rail, {
              autoAlpha: self.isActive ? 1 : 0,
              duration: reduced ? 0 : 0.25,
              ease: "power2.out",
              overwrite: true,
            });
          },
        });

        // Sync initial visibility explicitly: on article pages the <article>
        // usually starts already active (it begins right under the sticky
        // header, above the "top 20%" line), so the rail must not rely solely
        // on onToggle firing later.
        gsap.set(rail, { autoAlpha: trigger.isActive ? 1 : 0 });

        return () => trigger.kill();
      }
    );

    return () => mm.revert();
  }, [targetSelector]);

  return (
    <div
      ref={railRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-[3.625rem] z-40 h-[2px] w-full"
      data-scroll-progress-wrapper
    >
      <div
        ref={barRef}
        data-scroll-progress
        className="h-full w-full origin-left bg-flare will-change-transform"
      />
    </div>
  );
}
