import type { Metadata } from "next";
import { ChartsPaperGrid } from "@/components/charts/ChartsPaperGrid";
import { resolvePaperCharts } from "@/lib/charts/paper-charts-live";
import { buildPageMetadata } from "@/lib/seo";

// The paper artwork is each playlist's live Spotify cover, read from the
// RADAR playlist store. Revalidating hourly means a cover changed in Spotify
// reaches the page on the next sync + revalidation without a redeploy, while
// the page still serves from cache in between.
export const revalidate = 3600;

export const metadata: Metadata = buildPageMetadata({
  title: "Charts",
  description:
    "Every official RADAR chart on its own sheet — TOP 10 RADAR, TOP 100 ABUJA and THE GREAT WALL ABUJA. Pick one up to read the full chart.",
  path: "/charts",
});

export default async function ChartsIndexPage() {
  const charts = await resolvePaperCharts();
  return <ChartsPaperGrid charts={charts} />;
}
