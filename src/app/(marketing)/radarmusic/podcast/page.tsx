import type { Metadata } from "next";
import { DimbBrainOpener } from "@/components/marketing/DimbBrainOpener";
import { DimbPodcast } from "@/components/marketing/DimbPodcast";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "DuMb",
  description:
    "DuMb, the RADARMusic podcast: Deep in my bones. Conversations, track stories, and the records that never left us.",
  path: "/radarmusic/podcast",
});

export default function PodcastPage() {
  return (
    <main>
      {/* The page is sitemap-listed, so it needs a single h1 for heading
          hierarchy; the visual title is rendered by the opener. */}
      <h1 className="sr-only">DuMb — the RADARMusic podcast</h1>
      {/* The two-frame opening is now one frame. The second frame (the black
          screen carrying the animated logotype) is gone, and with it the
          scroll-snap wrapper that reserved a viewport for it - so the space it
          left behind is closed rather than merely emptied. */}
      <DimbBrainOpener />
      <DimbPodcast />
    </main>
  );
}
