import type { RadarSpotifyPlaylistPublic } from "@/types/radar-playlists";
import { RADAR_DEFAULT_PLAYLISTS } from "@/lib/spotify/playlist-defaults";
import { readRadarPlaylistStore, radarPlaylistStoreConfigured } from "@/lib/spotify/playlist-store";

export type ChartHighlight = { label: string; value: string };
export type ChartEmbed = { label: string; title: string; caption: string; href: string };
export type PaperChart = {
  slug: string;
  playlistId: string;
  title: string;
  description: string;
  ownerName: string;
  spotifyUrl: string;
  image: string;
  imageAlt: string;
  shape: number;
  accent: string;
  highlights: ChartHighlight[];
  embeds: ChartEmbed[];
};

const PLACEHOLDER = "/images/charts/paper-placeholder.svg";

function playlist(id: string) {
  const found = RADAR_DEFAULT_PLAYLISTS.find((entry) => entry.id === id);
  if (!found) throw new Error(`Unknown RADAR playlist: ${id}`);
  return found;
}

export const PAPER_CHARTS: ReadonlyArray<PaperChart> = [
  {
    slug: "top-10-radar",
    playlistId: "top-10-radar",
    title: playlist("top-10-radar").title,
    description: playlist("top-10-radar").description ?? "",
    ownerName: playlist("top-10-radar").ownerName ?? "remRADAR",
    spotifyUrl: playlist("top-10-radar").spotifyUrl,
    image: PLACEHOLDER,
    imageAlt: "TOP 10 RADAR — chart artwork placeholder",
    shape: 1,
    accent: "#b7ff00",
    highlights: [
      { label: "Records", value: "10" },
      { label: "Cadence", value: "Weekly" },
      { label: "Scope", value: "Global signal" },
      { label: "Source", value: "Spotify" },
    ],
    embeds: [
      { label: "The ten", title: "This week's ten", caption: "The records currently moving the RADAR signal, in official Spotify order.", href: playlist("top-10-radar").spotifyUrl },
      { label: "Movement", title: "Biggest climbers", caption: "The records gaining the most ground week over week.", href: playlist("top-10-radar").spotifyUrl },
      { label: "New entry", title: "First appearance", caption: "The record that broke into the ten this week.", href: playlist("top-10-radar").spotifyUrl },
      { label: "Holdover", title: "Still standing", caption: "The longest-running record inside the ten.", href: playlist("top-10-radar").spotifyUrl },
    ],
  },
  {
    slug: "top-100-abuja",
    playlistId: "top-100-abuja",
    title: playlist("top-100-abuja").title,
    description: playlist("top-100-abuja").description ?? "",
    ownerName: playlist("top-100-abuja").ownerName ?? "remRADAR",
    spotifyUrl: playlist("top-100-abuja").spotifyUrl,
    image: PLACEHOLDER,
    imageAlt: "TOP 100 ABUJA — chart artwork placeholder",
    shape: 2,
    accent: "#ffb700",
    highlights: [
      { label: "Records", value: "100" },
      { label: "Cadence", value: "Weekly" },
      { label: "Scope", value: "Abuja" },
      { label: "Source", value: "Spotify" },
    ],
    embeds: [
      { label: "The city", title: "Abuja, counted", caption: "One hundred records counted out of the capital, in official Spotify order.", href: playlist("top-100-abuja").spotifyUrl },
      { label: "Airwaves", title: "Radio rotation", caption: "What the Abuja airwaves are actually playing.", href: playlist("top-100-abuja").spotifyUrl },
      { label: "Clubs", title: "After dark", caption: "The records running the city's rooms and streets.", href: playlist("top-100-abuja").spotifyUrl },
      { label: "Streets", title: "Word of mouth", caption: "What the city is passing around before the charts catch up.", href: playlist("top-100-abuja").spotifyUrl },
    ],
  },
  {
    slug: "the-great-wall-abuja",
    playlistId: "the-great-wall-abuja",
    title: playlist("the-great-wall-abuja").title,
    description: playlist("the-great-wall-abuja").description ?? "",
    ownerName: playlist("the-great-wall-abuja").ownerName ?? "remRADAR",
    spotifyUrl: playlist("the-great-wall-abuja").spotifyUrl,
    image: PLACEHOLDER,
    imageAlt: "THE GREAT WALL ABUJA — chart artwork placeholder",
    shape: 3,
    accent: "#c77dff",
    highlights: [
      { label: "Records", value: "Wall" },
      { label: "Cadence", value: "Rolling" },
      { label: "Scope", value: "Abuja" },
      { label: "Source", value: "Spotify" },
    ],
    embeds: [
      { label: "The wall", title: "Holding the line", caption: "The records that refuse to leave the wall, in official Spotify order.", href: playlist("the-great-wall-abuja").spotifyUrl },
      { label: "Long run", title: "Endurance", caption: "The records with the longest unbroken stay.", href: playlist("the-great-wall-abuja").spotifyUrl },
      { label: "Return", title: "Back on the wall", caption: "Records that left and found their way back.", href: playlist("the-great-wall-abuja").spotifyUrl },
      { label: "Edge", title: "At the boundary", caption: "The records closest to falling off the wall.", href: playlist("the-great-wall-abuja").spotifyUrl },
    ],
  },
];

export function getPaperChart(slug: string): PaperChart | undefined {
  return PAPER_CHARTS.find((chart) => chart.slug === slug);
}

/**
 * Resolve each chart's paper artwork to its live Spotify playlist cover.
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
    const cover = covers.get(chart.playlistId);
    if (!cover) return chart;
    return {
      ...chart,
      image: cover,
      imageAlt: `${chart.title} — official Spotify playlist cover`,
    };
  });
}

export function getPaperChartSlugs(): string[] {
  return PAPER_CHARTS.map((chart) => chart.slug);
}

export function getNextPaperChart(slug: string): PaperChart {
  const index = PAPER_CHARTS.findIndex((chart) => chart.slug === slug);
  return PAPER_CHARTS[(index + 1) % PAPER_CHARTS.length];
}

export function toIpodPlaylist(chart: PaperChart, live?: RadarSpotifyPlaylistPublic) {
  return {
    id: chart.playlistId,
    title: chart.title,
    artworkUrl: live?.artworkUrl,
    spotifyUrl: chart.spotifyUrl,
    tracks: live?.tracks ?? [],
    ownerName: chart.ownerName,
    metadataStatus: live?.metadataStatus ?? ("pending" as const),
  };
}
