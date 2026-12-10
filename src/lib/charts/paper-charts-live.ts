import { PAPER_CHARTS, type PaperChart } from "@/lib/charts/paper-charts";
import { readRadarPlaylistStore, radarPlaylistStoreConfigured } from "@/lib/spotify/playlist-store";

/**
 * Resolve each chart's paper artwork to its live Spotify playlist cover.
 *
 * This lives in its own module, separate from `paper-charts.ts`, on purpose:
 * `paper-charts.ts` is imported by client components (ChartDetail, the paper
 * grid) for its types and pure helpers, so it must stay free of any Node-only
 * dependency. The playlist store reaches `sharp` (via media-storage), which
 * cannot be bundled for the browser. Keeping the resolver here means only the
 * server route imports the store, and the client bundle stays clean.
 *
 * The cover is not scraped from the playlist page: the Spotify sync already
 * stores the largest image Spotify reports for each playlist as `artworkUrl`
 * in the RADAR playlist store, and that value is refreshed on every sync. So
 * reading it here means the paper follows the playlist cover automatically —
 * when the cover changes in Spotify, the next sync updates `artworkUrl` and
 * the paper picks it up on the next revalidation. No scraping, no hardcoded
 * image URLs, and nothing to update by hand.
 *
 * Falls back to the bundled placeholder for any chart whose artwork has not
 * been synchronised yet, or when the store is unreachable — a missing cover
 * must never break the page.
 */
export async function resolvePaperCharts(): Promise<ReadonlyArray<PaperChart>> {
  if (!radarPlaylistStoreConfigured()) return PAPER_CHARTS;

  let covers: Map<string, string>;
  try {
    const snapshot = await readRadarPlaylistStore();
    covers = new Map(
      (snapshot?.state.config.playlists ?? [])
        .filter((entry) => typeof entry.artworkUrl === "string" && entry.artworkUrl.length > 0)
        .map((entry) => [entry.id, entry.artworkUrl as string]),
    );
  } catch {
    // A store outage degrades to the placeholder rather than failing the page.
    return PAPER_CHARTS;
  }

  if (covers.size === 0) return PAPER_CHARTS;

  return PAPER_CHARTS.map((chart) => {
    // Bundled chart artwork is intentional for the paper-fold landing page;
    // only legacy placeholder cards may fall back to a synced playlist cover.
    if (!chart.image.endsWith("/paper-placeholder.svg")) return chart;
    const cover = covers.get(chart.playlistId);
    if (!cover) return chart;
    return {
      ...chart,
      image: cover,
      imageAlt: `${chart.title} — official Spotify playlist cover`,
    };
  });
}
