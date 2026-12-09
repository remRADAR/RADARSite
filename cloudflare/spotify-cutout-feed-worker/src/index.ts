export interface Env {
  RADAR_CUTOUT_FEED_URL: string;
  RADAR_CUTOUT_FEED_TOKEN: string;
}

interface ScheduledController {
  scheduledTime: number;
  cron: string;
}

interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

/**
 * Hourly refresh of the RADARCharts -> Spotify cutout feed.
 *
 * Calls the app's /api/spotify/cutouts/refresh endpoint, which rebuilds the
 * feed from the live published content store, persists a snapshot, and — only
 * when Spotify write credentials exist — syncs the public "Song Stories"
 * playlist.
 *
 * This worker does NOT talk to Spotify. There is no Spotify endpoint to write
 * in-player notes; see src/lib/spotify/cutout-feed.ts for the full explanation.
 */
const worker = {
  async scheduled(_controller: ScheduledController, env: Env, ctx: WorkerExecutionContext) {
    ctx.waitUntil(runRefresh(env));
  },
};

export default worker;

async function runRefresh(env: Env) {
  const response = await fetch(env.RADAR_CUTOUT_FEED_URL, {
    method: "POST",
    headers: {
      authorization: `Bearer ${env.RADAR_CUTOUT_FEED_TOKEN}`,
      "content-type": "application/json",
      "user-agent": "RADARCharts-Cutout-Feed/1.0",
    },
    body: JSON.stringify({ source: "cloudflare-cron" }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`RADARCharts cutout feed refresh failed: HTTP ${response.status} ${detail.slice(0, 300)}`);
  }
}
