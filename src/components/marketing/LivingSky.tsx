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
 * Reconcile the clock phase with the screen mode.
 *
 * The sky is the footer's own animation and it must agree with the page it
 * sits on: a night sky under a bright page (or a noon sky under a dark one)
 * reads as a broken surface. The clock still drives the phase, but the mode
 * has the final say on day vs night:
 *
 *   light mode -> never night/evening; fall back to afternoon
 *   dark mode  -> never morning/afternoon; fall back to night
 *
 * Morning/afternoon and evening/night are the two halves, so a mode change
 * only ever nudges the phase across that one boundary — the cloud drift and
 * the tint crossfade keep running through it.
 */
function reconcilePhase(clockPhase: SkyPhase, mode: "light" | "dark"): SkyPhase {
  const isDay = clockPhase === "morning" || clockPhase === "afternoon";
  if (mode === "light" && !isDay) return "afternoon";
  if (mode === "dark" && isDay) return "night";
  return clockPhase;
}

function currentMode(): "light" | "dark" {
  if (typeof document === "undefined") return "dark";
  return document.documentElement.classList.contains("theme-light") ? "light" : "dark";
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
    const sync = () => setPhase(reconcilePhase(phaseForHour(new Date().getHours()), currentMode()));
    sync();
    const timer = window.setInterval(sync, 30_000);

    // The theme toggle flips a class on <html>; watch it so the sky crosses
    // day/night the moment the mode changes, not on the next 30s tick.
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    return () => {
      window.clearInterval(timer);
      observer.disconnect();
    };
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
