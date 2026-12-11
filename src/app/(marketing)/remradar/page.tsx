import type { Metadata } from "next";
import { RemRadarPortfolio } from "@/components/remradar/RemRadarPortfolio";

export const metadata: Metadata = {
  title: "remRADAR — Official Media Signal",
  description:
    "The official remRADAR media page for RADARCharts by REM: releases, official videos, and the Royal Empire Management catalog.",
  alternates: { canonical: "https://radarcharts.net/remradar" },
  openGraph: {
    title: "remRADAR — Official Media Signal",
    description:
      "Official releases, official videos, and the living catalog behind RADARCharts by REM.",
    url: "https://radarcharts.net/remradar",
    type: "website",
    images: [{ url: "/media/remradar/radar-reference.png", alt: "Celestial RADARMusic moon reference" }],
  },
};

export default function RemRadarPage() {
  return <RemRadarPortfolio />;
}
