#!/usr/bin/env node
/**
 * Prepare the Capacitor webDir (`www/`) for the Android shell.
 *
 * WHY THIS EXISTS
 * ---------------
 * `capacitor.config.json` points `webDir` at `www`, but this project is a
 * server-rendered Next.js app, not a static export. `npx cap sync` refuses to run
 * when webDir is missing, and copying a full Next build into the APK would be
 * wrong anyway: the shell loads the live site from `server.url`
 * (https://radarcharts.net), so the WebView never reads these files.
 *
 * What the shell DOES need from webDir is the offline fallback, because
 * `server.errorPath` is resolved relative to it. So this script produces exactly
 * that: a minimal, valid webDir containing `offline.html` and an index that
 * redirects to the live site (used only if the shell is ever pointed at local
 * assets instead of the remote URL).
 *
 * Idempotent. Safe to run on every build.
 */
import { mkdir, copyFile, writeFile, access } from "node:fs/promises";
import { constants } from "node:fs";
import path from "node:path";

const root = process.cwd();
const www = path.join(root, "www");
const offlineSrc = path.join(root, "public", "offline.html");

const exists = async (p) => {
  try {
    await access(p, constants.F_OK);
    return true;
  } catch {
    return false;
  }
};

async function main() {
  await mkdir(www, { recursive: true });

  if (!(await exists(offlineSrc))) {
    console.error(
      `[cap:www] FATAL: ${path.relative(root, offlineSrc)} is missing.\n` +
        "The Android shell's server.errorPath points at offline.html; without it a\n" +
        "network failure shows a blank WebView instead of the offline screen.",
    );
    process.exit(1);
  }

  await copyFile(offlineSrc, path.join(www, "offline.html"));

  // Only used when the shell is configured for bundled assets. With
  // server.url set, Capacitor loads the remote site and never reads this.
  await writeFile(
    path.join(www, "index.html"),
    `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>RADARCharts</title>
    <meta http-equiv="refresh" content="0; url=https://radarcharts.net" />
    <style>
      html,body{margin:0;height:100%;background:#07090f;color:#eef2ff;
        font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
        display:grid;place-items:center}
      a{color:#4ade80}
    </style>
  </head>
  <body>
    <p>Opening <a href="https://radarcharts.net">RADARCharts</a>&hellip;</p>
  </body>
</html>
`,
    "utf8",
  );

  console.log("[cap:www] webDir ready: www/offline.html + www/index.html");
}

main().catch((err) => {
  console.error("[cap:www] FAILED:", err);
  process.exit(1);
});
