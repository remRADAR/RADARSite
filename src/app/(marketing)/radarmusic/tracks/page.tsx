import type { Metadata } from "next";
import { RadarPlaylistsExperience } from "@/components/marketing/RadarPlaylistsExperience";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = (() => {
  const base = buildPageMetadata({
    title: "TrackStory",
    description: "Track-centred editorial stories and synchronized listening notes from RADARCharts.",
    path: "/radarmusic/tracks",
  });
  // Advertise the machine-readable cutout feed alongside the HTML page, so
  // crawlers and aggregators can find the JSON / JSON-LD / CSV forms directly.
  return {
    ...base,
    alternates: {
      ...base.alternates,
      types: {
        "application/json": "/api/spotify/cutouts",
        "application/ld+json": "/api/spotify/cutouts?format=jsonld",
        "text/csv": "/api/spotify/cutouts?format=csv",
      },
    },
  };
})();

// TEMPORARY: the Tracks fallback opens the shared playlist player pod while
// the TrackStory index view is rebuilt. Restore the editorial index from git
// history (revert of the moon landing commit) when the new view lands.
export default function TracksPage() {
  return <RadarPlaylistsExperience />;
}
