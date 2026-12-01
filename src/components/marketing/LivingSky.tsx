"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./LivingSky.module.css";

const SKY_PHASES = ["morning", "afternoon", "evening", "night"] as const;
type SkyPhase = (typeof SKY_PHASES)[number];

/**
 * Local device time -> atmospheric phase. Hours only, so a visitor's clock
 * crossing midnight simply lands back on `night`; no date arithmetic.
 */
function phaseForHour(hour: number): SkyPhase {
  if (hour >= 5 && hour <= 10) return "morning";
  if (hour >= 11 && hour <= 15) return "afternoon";
  if (hour >= 16 && hour <= 18) return "evening";
  return "night";
}

/**
 * The footer's Living Sky.
 *
 * Renders the approved master photograph as a static base layer and a
 * sky-only cut of the same photograph above it, inside a frame that keeps the
 * master's aspect ratio (16:9 desktop, 9:16 phone). Only the sky layer is
 * transformed, so cloud drift can never cross the horizon: the foreground is
 * the base image and is never repainted, scaled or recoloured.
 *
 * The phase is read after mount (never during SSR) to avoid a hydration
 * mismatch, and re-read every 30s so a boundary is crossed within half a
 * minute. All blending is done by CSS transitions, not per-frame work.
 */
export function LivingSky() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<SkyPhase | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const sync = () => setPhase(phaseForHour(new Date().getHours()));
    sync();
    const timer = window.setInterval(sync, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const node = hostRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: "25% 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={hostRef}
      className={styles.scene}
      data-phase={phase ?? undefined}
      aria-hidden="true"
    >
      <div className={styles.frame}>
        <div className={styles.stage}>
          <div className={styles.base} />
          <div className={styles.skyClip} data-active={inView ? "true" : "false"}>
            <div className={`${styles.sky} ${styles.skyFar}`} />
            <div className={`${styles.sky} ${styles.skyNear}`} />
          </div>
          {SKY_PHASES.map((item) => (
            <div
              key={item}
              className={styles.tint}
              data-tint={item}
              data-on={phase === item ? "true" : "false"}
            />
          ))}
        </div>
        <div className={styles.scrim} />
      </div>
    </div>
  );
}
