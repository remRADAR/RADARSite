"use client";

import { useEffect, useRef, useState } from "react";
import NeuralBrain from "./neural-brain/NeuralBrainCore";
import styles from "./DimbBrainOpener.module.css";

const FALLBACK_INK = "#D9DEE8";

function readInkToken(): string {
  if (typeof window === "undefined") return FALLBACK_INK;
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue("--ink")
    .trim();
  return value || FALLBACK_INK;
}

/**
 * Frame 1 of the DuMb podcast opener.
 *
 * The baby photograph and every one of its beats (the grab, the ear-cup
 * highlights, the welcome audio, the vibe bob) are gone. In their place sits
 * the supplied NeuralBrain component: a canvas point-cloud brain that rotates
 * on its own, reacts to the pointer, and fires travelling pulses along its
 * edges.
 *
 * Composition order is unchanged from the frame this replaces: the figure,
 * then the statement, then the scroll indicator.
 *
 * The canvas is mounted only once the section is near the viewport, so the
 * animation loop stays off during the rest of the page's life, and it is torn
 * down on unmount by the component's own effect cleanup.
 */
export function DimbBrainOpener() {
  const sectionRef = useRef<HTMLElement | null>(null);
  // No IntersectionObserver (very old browsers): start mounted so the frame is
  // never left empty. Everything else waits for the observer below. Computed in
  // the initialiser rather than an effect so nothing sets state during mount.
  const [mounted, setMounted] = useState(
    () => typeof window !== "undefined" && typeof IntersectionObserver === "undefined",
  );
  // The canvas used to hard-paint a black field with fixed pale particles, so
  // in light mode it sat as a black box on paper. Now the canvas stays
  // transparent and its particles take the live --ink token, so the figure
  // inverts with the theme like every other outline on the site.
  const [ink, setInk] = useState(readInkToken);

  useEffect(() => {
    const root = document.documentElement;
    const observer = new MutationObserver(() => setInk(readInkToken()));
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setMounted(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      className={styles.intro}
      aria-label="DuMb podcast opening"
      tabIndex={0}
    >
      <p className={styles.kicker}>(02 / DuMb)</p>

      <div className={styles.composition}>
        <div className={styles.stage}>
          <div aria-hidden="true" className={styles.floorShadow} />
          {mounted ? (
            <div className={styles.brain}>
              <NeuralBrain
                brainScale={1.2}
                meshOpacity={0.06}
                edgeGlow={0.9}
                autoRotation
                autoRotationSpeed={0.035}
                pulseEnabled
                pulseInterval={4.4}
                backgroundColor="transparent"
                particleColor={ink}
                meshColor={ink}
              />
            </div>
          ) : (
            // Reserve the same box before the canvas mounts so the frame never
            // jumps as the opener scrolls into view.
            <div aria-hidden="true" className={styles.brain} />
          )}
        </div>

        <p className={styles.statement}>REMEMBER, DON&apos;T STAY DUMB ON THE RADAR</p>

        <p className={styles.captionLine}>
          Deep in my bones, the records that never left us.
        </p>
      </div>

      <p className={styles.scrollCue}>
        <span>Scroll</span>
        <span aria-hidden="true" className={styles.scrollArrow}>
          ↓
        </span>
      </p>
    </section>
  );
}
