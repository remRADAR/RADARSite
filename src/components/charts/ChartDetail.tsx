"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { RadarIpodPlayer } from "@/components/marketing/RadarIpodPlayer";
import { ChartSpotlight } from "./ChartSpotlight";
import type { PaperChart } from "@/lib/charts/paper-charts";
import { toIpodPlaylist } from "@/lib/charts/paper-charts";
import type { RadarSpotifyPlaylistPublic } from "@/types/radar-playlists";
import styles from "./ChartDetail.module.css";

type ChartDetailProps = {
  chart: PaperChart;
  nextChart: { slug: string; title: string };
};

type PlaylistPayload = {
  config: { playlists: RadarSpotifyPlaylistPublic[] } | null;
};

export function ChartDetail({ chart, nextChart }: ChartDetailProps) {
  const [live, setLive] = useState<RadarSpotifyPlaylistPublic | undefined>();
  const [trackIndex, setTrackIndex] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/spotify/playlists", { cache: "no-store" })
      .then(async (response) =>
        response.ok ? ((await response.json()) as PlaylistPayload) : null,
      )
      .then((payload) => {
        if (cancelled || !payload?.config) return;
        const match = payload.config.playlists.find(
          (entry) => entry.id === chart.playlistId,
        );
        if (match) setLive(match);
      })
      .catch(() => {
        /* the player falls back to its pending state */
      });
    return () => {
      cancelled = true;
    };
  }, [chart.playlistId]);

  const playlist = useMemo(() => toIpodPlaylist(chart, live), [chart, live]);

  // The pod is only playable when it is handed an embed URL. Without this the
  // player falls back to a static track list and the visitor has to leave the
  // page to hear the chart. The Spotify playlist id is taken from the chart's
  // own spotifyUrl, so the embed is always that chart's own playlist.
  const embeddedPlayerUrl = useMemo(() => {
    const match = chart.spotifyUrl.match(/playlist\/([A-Za-z0-9]+)/);
    return match ? `https://open.spotify.com/embed/playlist/${match[1]}?utm_source=generator&theme=0` : undefined;
  }, [chart.spotifyUrl]);

  return (
    <div className={styles.page} style={{ ["--chart-accent" as string]: chart.accent }}>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <Link href="/charts">Charts</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{chart.title}</span>
      </nav>

      <header className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.kicker}>{chart.ownerName}</p>
          <h1 className={styles.title}>{chart.title}</h1>
          <p className={styles.description}>{chart.description}</p>
          <a className={styles.spotifyLink} href={chart.spotifyUrl} target="_blank" rel="noopener noreferrer">
            Open on Spotify <span aria-hidden="true">↗</span>
          </a>
        </div>

        <figure className={styles.featured}>
          <div className={styles.featuredFrame}>
            <Image
              src={chart.image}
              alt={chart.imageAlt}
              fill
              sizes="(max-width: 900px) 100vw, 40vw"
              className={styles.featuredImage}
              priority
            />
          </div>
          <figcaption className={styles.featuredCaption}>Featured artwork — {chart.title}</figcaption>
        </figure>
      </header>

      <section className={styles.playerSection} aria-label="Pod player">
        <div className={styles.playerHead}>
          <p className={styles.kicker}>Pod player</p>
          <h2 className={styles.sectionTitle}>Play the chart</h2>
        </div>
        <RadarIpodPlayer
          playlist={playlist}
          embeddedPlayerUrl={embeddedPlayerUrl}
          externalUrl={chart.spotifyUrl}
          externalLabel="Open playlist ↗"
          trackIndex={trackIndex}
          onTrackChange={setTrackIndex}
        />
      </section>

      <section className={styles.highlights} aria-label="Story highlights">
        <div className={styles.playerHead}>
          <p className={styles.kicker}>Story highlights</p>
          <h2 className={styles.sectionTitle}>What this chart is</h2>
        </div>
        <dl className={styles.highlightGrid}>
          {chart.highlights.map((highlight) => (
            <div key={highlight.label} className={styles.highlight}>
              <dt className={styles.highlightLabel}>{highlight.label}</dt>
              <dd className={styles.highlightValue}>{highlight.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <ChartSpotlight embeds={chart.embeds} accent={chart.accent} />

      <nav className={styles.next} aria-label="Next chart">
        <span className={styles.nextLabel}>Next chart</span>
        <Link href={`/charts/${nextChart.slug}`} className={styles.nextLink}>
          {nextChart.title} <span aria-hidden="true">→</span>
        </Link>
      </nav>
    </div>
  );
}
