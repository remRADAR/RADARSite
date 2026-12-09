import { NextRequest, NextResponse } from "next/server";
import { getSessionCookieName, isSessionValid } from "@/lib/studio-server";
import { readPublishedContent } from "@/lib/content-server";
import { buildCutoutFeed, cutoutFeedGaps } from "@/lib/spotify/cutout-feed";

/**
 * The editorial work queue for the Spotify cutout integration: every published
 * track that has no cutout cards yet.
 *
 * This is the same `gaps` array the hourly refresh route returns, read straight
 * from the live published content store rather than from the persisted feed
 * snapshot \u2014 so the Studio shows what is true now, not what was true at the last
 * cron run.
 *
 * Auth: admin Studio session only. This is an internal editorial view; it is
 * never public and never cached.
 */
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

function json(data: unknown, init?: ResponseInit) {
  const response = NextResponse.json(data, init);
  response.headers.set("Cache-Control", NO_STORE["Cache-Control"]);
  return response;
}

export async function GET(request: NextRequest) {
  if (!isSessionValid(request.cookies.get(getSessionCookieName())?.value)) {
    return json({ error: "Admin authentication required" }, { status: 401 });
  }

  try {
    const content = await readPublishedContent();
    const feed = buildCutoutFeed(content);
    const gaps = cutoutFeedGaps(feed);

    // A track with no Spotify id can never enter the playlist, so it is a
    // different kind of gap from "published on Spotify, no cutout written yet".
    // Surface that distinction instead of flattening it away.
    const bySlug = new Map(feed.tracks.map((track) => [track.slug, track]));
    const rows = gaps.map((gap) => {
      const track = bySlug.get(gap.slug);
      return {
        ...gap,
        spotifyTrackId: track?.spotifyTrackId ?? null,
        cutoutUrl: track?.cutoutUrl ?? null,
        onSpotify: Boolean(track?.spotifyTrackId),
      };
    });

    return json({
      checkedAt: new Date().toISOString(),
      revision: feed.revision,
      counts: feed.counts,
      gaps: rows,
      summary: {
        total: rows.length,
        onSpotify: rows.filter((row) => row.onSpotify).length,
        notOnSpotify: rows.filter((row) => !row.onSpotify).length,
      },
    });
  } catch (error) {
    return json(
      { error: error instanceof Error ? error.message : "Unable to read the cutout gaps" },
      { status: 503 },
    );
  }
}
