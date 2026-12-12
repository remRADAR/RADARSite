"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ChartEmbed } from "@/lib/charts/paper-charts";
import styles from "./ChartSpotlight.module.css";

type ChartSpotlightProps = {
  embeds: ReadonlyArray<ChartEmbed>;
  accent: string;
};

export function ChartSpotlight({ embeds, accent }: ChartSpotlightProps) {
  const trackRef = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const measure = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const { scrollLeft, scrollWidth, clientWidth } = track;
    setAtStart(scrollLeft <= 2);
    setAtEnd(scrollLeft + clientWidth >= scrollWidth - 2);

    const cards = Array.from(track.children) as HTMLElement[];
    let nearest = 0;
    let best = Number.POSITIVE_INFINITY;
    cards.forEach((card, index) => {
      const distance = Math.abs(card.offsetLeft - track.offsetLeft - scrollLeft);
      if (distance < best) {
        best = distance;
        nearest = index;
      }
    });
    setActive(nearest);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    measure();
    track.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      track.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [measure]);

  const scrollToIndex = useCallback((index: number) => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.children[index] as HTMLElement | undefined;
    if (!card) return;
    track.scrollTo({ left: card.offsetLeft - track.offsetLeft, behavior: "smooth" });
  }, []);

  const step = useCallback(
    (direction: -1 | 1) => {
      const next = Math.min(embeds.length - 1, Math.max(0, active + direction));
      scrollToIndex(next);
    },
    [active, embeds.length, scrollToIndex],
  );

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLUListElement>) => {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        step(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        step(-1);
      }
    },
    [step],
  );

  return (
    <section
      className={styles.spotlight}
      style={{ ["--spot-accent" as string]: accent }}
      aria-roledescription="carousel"
      aria-label="Chart spotlight"
    >
      <div className={styles.head}>
        <div>
          <p className={styles.kicker}>Spotlight</p>
          <h2 className={styles.title}>The chart, in pieces</h2>
        </div>
        <div className={styles.controls}>
          <span className={styles.counter} aria-live="polite">
            {String(active + 1).padStart(2, "0")}
            <span aria-hidden="true"> / </span>
            {String(embeds.length).padStart(2, "0")}
          </span>
          <button type="button" className={styles.arrow} data-tv-focusable="spotlight-prev" onClick={() => step(-1)} disabled={atStart} aria-label="Previous embed">
            <span aria-hidden="true">←</span>
          </button>
          <button type="button" className={styles.arrow} data-tv-focusable="spotlight-next" onClick={() => step(1)} disabled={atEnd} aria-label="Next embed">
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>

      <ul
        className={styles.track}
        ref={trackRef}
        onKeyDown={onKeyDown}
        tabIndex={-1}
        data-tv-rail="chart-spotlight"
        aria-label="Chart embeds"
      >
        {embeds.map((embed, index) => (
          <li
            key={`${embed.label}-${index}`}
            className={styles.card}
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${embeds.length}: ${embed.title}`}
          >
            <a
              className={styles.cardLink}
              href={embed.href}
              target="_blank"
              rel="noopener noreferrer"
              data-tv-focusable={`spotlight:${index}`}
            >
              <span className={styles.cardLabel}>{embed.label}</span>
              <span className={styles.cardTitle}>{embed.title}</span>
              <span className={styles.cardCaption}>{embed.caption}</span>
              <span className={styles.cardCta}>Listen on Spotify <span aria-hidden="true">↗</span></span>
            </a>
          </li>
        ))}
      </ul>

      <div className={styles.dots} role="tablist" aria-label="Choose an embed">
        {embeds.map((embed, index) => (
          <button
            key={`dot-${embed.label}-${index}`}
            type="button"
            role="tab"
            aria-selected={index === active}
            aria-label={`Go to ${embed.title}`}
            className={index === active ? styles.dotActive : styles.dot}
            onClick={() => scrollToIndex(index)}
          />
        ))}
      </div>
    </section>
  );
}
