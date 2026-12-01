import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChartDetail } from "@/components/charts/ChartDetail";
import {
  getNextPaperChart,
  getPaperChart,
  getPaperChartSlugs,
} from "@/lib/charts/paper-charts";
import { resolvePaperCharts } from "@/lib/charts/paper-charts-live";
import { buildPageMetadata } from "@/lib/seo";

// The featured image is the playlist's live Spotify cover, so the page
// revalidates hourly to follow a cover change without a redeploy.
export const revalidate = 3600;

export const dynamicParams = false;

export function generateStaticParams() {
  return getPaperChartSlugs().map((slug) => ({ slug }));
}

type ChartPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: ChartPageProps): Promise<Metadata> {
  const { slug } = await params;
  const chart = getPaperChart(slug);
  if (!chart) return {};
  return buildPageMetadata({
    title: `${chart.title} — Charts`,
    description: chart.description,
    path: `/charts/${chart.slug}`,
    image: chart.image,
    type: "article",
  });
}

export default async function ChartPage({ params }: ChartPageProps) {
  const { slug } = await params;
  const charts = await resolvePaperCharts();
  const chart = charts.find((entry) => entry.slug === slug);
  if (!chart) notFound();

  const next = getNextPaperChart(slug);

  return (
    <ChartDetail
      chart={chart}
      nextChart={{ slug: next.slug, title: next.title }}
    />
  );
}
