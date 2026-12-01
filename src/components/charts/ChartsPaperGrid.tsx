"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import CrumpledPaperReveal from "./framer/CrumpledPaperReveal";
import type { PaperChart } from "@/lib/charts/paper-charts";
import styles from "./ChartsPaperGrid.module.css";

type ChartsPaperGridProps = {
  charts: ReadonlyArray<PaperChart>;
};

export function ChartsPaperGrid({ charts }: ChartsPaperGridProps) {
  const [mounted, setMounted] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <div className={styles.page}>
      <header className={styles.masthead}>
        <p className={styles.kicker}>RADARCharts</p>
        <h1 className={styles.title}>
          The charts, <em>unfolded</em>.
        </h1>
        <p className={styles.lede}>
          Every official RADAR chart, printed on its own sheet. Pick one up to
          read the full chart — the records, the story, and the sound.
        </p>
      </header>

      <div className={styles.grid} ref={gridRef}>
        {charts.map((chart, index) => (
          <article key={chart.slug} className={styles.paperCell}>
            <div className={styles.paperStage}>
              {mounted ? (
                <CrumpledPaperReveal
                  image={{ src: chart.image, alt: chart.imageAlt }}
                  alt={chart.imageAlt}
                  link={`/charts/${chart.slug}`}
                  trigger="hover"
                  fold="thirds"
                  shape={chart.shape}
                  ratio="4:5"
                  paper="#f4f0e7"
                  creases={62}
                  finish="satin"
                  light={60}
                  ballSize={140}
                  style={{ width: "100%", height: "100%" }}
                />
              ) : (
                <div className={styles.paperSkeleton} aria-hidden="true" />
              )}
            </div>

            <div className={styles.paperMeta}>
              <span className={styles.paperIndex}>
                {String(index + 1).padStart(2, "0")}
              </span>
              <h2 className={styles.paperTitle}>
                <Link href={`/charts/${chart.slug}`}>{chart.title}</Link>
              </h2>
              <p className={styles.paperOwner}>{chart.ownerName}</p>
              <p className={styles.paperDescription}>{chart.description}</p>
              <Link
                href={`/charts/${chart.slug}`}
                className={styles.paperCta}
                aria-label={`Open the ${chart.title} chart`}
              >
                Open chart <span aria-hidden="true">→</span>
              </Link>
            </div>
          </article>
        ))}
      </div>

      <footer className={styles.footnote}>
        <p>
          Charts are counted from the official RADAR Spotify playlists. Order
          always follows Spotify.
        </p>
      </footer>
    </div>
  );
}
