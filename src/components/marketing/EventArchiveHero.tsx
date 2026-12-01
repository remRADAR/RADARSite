"use client";

import { useMemo } from "react";
import { HeroCinematic } from "./HeroCinematic";
import { getActiveHeroSlides, heroConfig } from "@/lib/radar-content";
import styles from "./EventArchiveHero.module.css";

export function EventArchiveHero() {
  const slides = useMemo(() => getActiveHeroSlides(), []);
  return (
    <section className={styles.hero} aria-labelledby="stayaktiv-archive-title">
      <div className={styles.media}>
        <HeroCinematic slides={slides} fallbackSrc={heroConfig.reducedMotionFallback} resolveSrc={(slide) => slide.src} />
      </div>
      <div className={styles.scrim} aria-hidden="true" />
      <div className={styles.logoFlow} aria-hidden="true">
        {/* The animated STAY AKTIV mark. A plain <img> on purpose: next/image
            would re-encode the GIF through the optimiser and flatten it to a
            single frame, killing the animation. The GIF carries its own alpha,
            so it sits on the hero with no background box. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/stayaktiv-mark.gif"
          alt=""
          width={384}
          height={384}
          className={styles.logoBase}
          decoding="async"
          loading="eager"
          draggable={false}
        />
      </div>
      <div className={styles.copy}>
        <p className={styles.eyebrow}>(stayAKTiV / Events)</p>
        <h1 id="stayaktiv-archive-title">stay<span>AKTiV</span>.</h1>
        <p>Live rooms, listening sessions, and the next places where culture moves.</p>
      </div>
      <p className={styles.signature}>A live events lane by RADARCharts / Abuja to the world.</p>
    </section>
  );
}
