import { NextRequest, NextResponse } from "next/server";
import { readPublishedContent } from "@/lib/content-server";
import {
  buildCutoutFeed,
  cutoutFeedByteLength,
  cutoutFeedToCsv,
  cutoutFeedToJsonLd,
  CUTOUT_FEED_MAX_BYTES,
} from "@/lib/spotify/cutout-feed";

/**
 * Public RADARCharts cutout feed.
 *
 * Read-only, published content only, never touches Spotify. This is the
 * supply-side artifact: a stable, checksummed, crawlable description of every
 * published track and its article cutouts.
 *
 * Formats:
 *   GET /api/spotify/cutouts                 -> application/json
 *   GET /api/spotify/cutouts?format=csv      -> text/csv
 *   GET /api/spotify/cutouts?format=jsonld   -> application/ld+json
 */
export const dynamic = "force-dynamic";

const CACHE_CONTROL = "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400";

export async function GET(request: NextRequest) {
  const format = (new URL(request.url).searchParams.get("format") || "json").toLowerCase();

  let feed;
  try {
    const content = await readPublishedContent();
    feed = buildCutoutFeed(content);
  } catch {
    return NextResponse.json(
      { error: "Cutout feed is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (cutoutFeedByteLength(feed) > CUTOUT_FEED_MAX_BYTES) {
    return NextResponse.json(
      { error: "Cutout feed exceeds the maximum published size." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (format === "csv") {
    return new NextResponse(cutoutFeedToCsv(feed), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'inline; filename="radarcharts-cutouts.csv"',
        "Cache-Control": CACHE_CONTROL,
        "X-Cutout-Revision": feed.revision,
      },
    });
  }

  if (format === "jsonld" || format === "json-ld") {
    return NextResponse.json(cutoutFeedToJsonLd(feed), {
      headers: { "Content-Type": "application/ld+json; charset=utf-8", "Cache-Control": CACHE_CONTROL, "X-Cutout-Revision": feed.revision },
    });
  }

  return NextResponse.json(feed, {
    headers: { "Cache-Control": CACHE_CONTROL, "X-Cutout-Revision": feed.revision },
  });
}
