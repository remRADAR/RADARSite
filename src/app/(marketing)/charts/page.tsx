import type { Metadata } from "next";
import { ChartsPaperGrid } from "@/components/charts/ChartsPaperGrid";
import { PAPER_CHARTS } from "@/lib/charts/paper-charts";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Charts",
  description:
    "Every official RADAR chart on its own sheet — TOP 10 RADAR, TOP 100 ABUJA and THE GREAT WALL ABUJA. Pick one up to read the full chart.",
  path: "/charts",
});

export default function ChartsIndexPage() {
  return <ChartsPaperGrid charts={PAPER_CHARTS} />;
}
