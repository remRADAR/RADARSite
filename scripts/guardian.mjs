#!/usr/bin/env node
/**
 * RADARSite guardian — the always-on regression gate.
 *
 * Fetches every critical public route, asserts it answers 200 and still
 * carries the content that proves it rendered (not an empty shell, not a 404
 * page served with a 200, not a page that lost its artwork), then asserts the
 * specific cross-page contracts that have broken before:
 *
 *   - /radarmusic still paints the landing moon and all five star signals
 *   - every chart detail page still resolves its own Spotify playlist
 *   - /charts still lists every chart
 *
 * Runs with plain Node (no build, no browser) so it is cheap enough to run on
 * every push, every PR and on a six-hourly schedule.
 *
 * Usage:
 *   node scripts/guardian.mjs                      # checks radarcharts.net
 *   GUARDIAN_BASE_URL=http://localhost:3000 node scripts/guardian.mjs
 *   GUARDIAN_ALLOW_FAIL=1 node scripts/guardian.mjs # report only, exit 0
 *
 * Exit code: 0 all clear, 1 at least one check failed.
 */

const BASE = (process.env.GUARDIAN_BASE_URL || "https://radarcharts.net").replace(/\/+$/, "");
const ALLOW_FAIL = process.env.GUARDIAN_ALLOW_FAIL === "1";
const TIMEOUT_MS = Number(process.env.GUARDIAN_TIMEOUT_MS || 20000);

/** A route plus the text that proves its real content rendered. */
const ROUTES = [
  { path: "/", marker: "RADARCharts by REM", why: "homepage shell" },
  { path: "/radarmusic", marker: "radar-moon-landing.png", why: "RADARMusic moon artwork" },
  { path: "/charts", marker: "TOP 100 ABUJA", why: "charts index lists the charts" },
  { path: "/remradar", marker: "remRADAR", why: "remRADAR media catalog" },
  { path: "/rem", marker: "REM", why: "legacy REM origin page" },
  { path: "/about", marker: "RADARCharts", why: "about page" },
  { path: "/about/ecosystem", marker: "RADARCharts", why: "ecosystem page" },
  { path: "/ontheradar", marker: "RADARCharts", why: "editorial home" },
  { path: "/motherland", marker: "RADARCharts", why: "motherland page" },
  { path: "/omajiverse", marker: "RADARCharts", why: "omajiverse page" },
];

const CHART_SLUGS = ["top-10-radar", "top-100-abuja", "the-great-wall-abuja"];

/** The five star signals that live on the moon. */
const SIGNALS = ["Charts", "Podcast", "Editorials", "Curated", "Legacies"];

const results = [];

function record(ok, name, detail) {
  results.push({ ok, name, detail });
  const tag = ok ? "  ok  " : " FAIL ";
  console.log(`[${tag}] ${name}${detail ? ` — ${detail}` : ""}`);
}

async function fetchText(path) {
  const url = BASE + path;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      redirect: "follow",
      signal: controller.signal,
      headers: { "user-agent": "RADARSiteGuardian/1.0 (+https://radarcharts.net)" },
    });
    const body = await response.text();
    return { url, status: response.status, body };
  } finally {
    clearTimeout(timer);
  }
}

async function checkRoute({ path, marker, why }) {
  try {
    const { status, body } = await fetchText(path);
    if (status !== 200) {
      record(false, `route ${path}`, `HTTP ${status}`);
      return;
    }
    if (body.length < 5000) {
      record(false, `route ${path}`, `suspiciously small body (${body.length} bytes) — likely an error shell`);
      return;
    }
    if (!body.includes(marker)) {
      record(false, `route ${path}`, `missing marker "${marker}" (${why})`);
      return;
    }
    record(true, `route ${path}`, `200, ${body.length} bytes`);
  } catch (error) {
    record(false, `route ${path}`, `request failed: ${error?.message || error}`);
  }
}

/** The moon must stay on the page, and its five signals with it. */
async function checkMoon() {
  try {
    const { body } = await fetchText("/radarmusic");
    const moon = body.includes("The RADARMUSIC moon");
    record(moon, "moon/landing artwork present", moon ? "img alt found" : "no moon <img> on /radarmusic");

    const found = SIGNALS.filter((label) => body.includes(`Open ${label}`));
    record(
      found.length === SIGNALS.length,
      "moon/star signals",
      found.length === SIGNALS.length
        ? `all ${SIGNALS.length} present`
        : `missing ${SIGNALS.filter((s) => !found.includes(s)).join(", ")}`,
    );
  } catch (error) {
    record(false, "moon/landing artwork present", `request failed: ${error?.message || error}`);
  }
}

/** Every chart page must resolve its own Spotify playlist. */
async function checkChartPlaylists() {
  for (const slug of CHART_SLUGS) {
    try {
      const { status, body } = await fetchText(`/charts/${slug}`);
      if (status !== 200) {
        record(false, `chart ${slug}`, `HTTP ${status}`);
        continue;
      }
      const playlists = new Set(
        [...body.matchAll(/open\.spotify\.com\/playlist\/([A-Za-z0-9]+)/g)].map((m) => m[1]),
      );
      if (playlists.size === 0) {
        record(false, `chart ${slug}`, "no Spotify playlist link resolved");
      } else if (playlists.size > 1) {
        record(false, `chart ${slug}`, `conflicting playlists: ${[...playlists].join(", ")}`);
      } else {
        record(true, `chart ${slug}`, `playlist ${[...playlists][0]}`);
      }
    } catch (error) {
      record(false, `chart ${slug}`, `request failed: ${error?.message || error}`);
    }
  }
}

async function main() {
  console.log(`RADARSite guardian → ${BASE}\n`);

  for (const route of ROUTES) await checkRoute(route);
  await checkMoon();
  await checkChartPlaylists();

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);

  if (failed.length > 0) {
    console.log(`\n${failed.length} failure(s):`);
    for (const f of failed) console.log(`  - ${f.name}: ${f.detail}`);
    if (ALLOW_FAIL) {
      console.log("\nGUARDIAN_ALLOW_FAIL=1 — reporting only, not failing the run.");
      return;
    }
    process.exitCode = 1;
    return;
  }

  console.log("All clear.");
}

main().catch((error) => {
  console.error("Guardian crashed:", error);
  process.exitCode = 1;
});
