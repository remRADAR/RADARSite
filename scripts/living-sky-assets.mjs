#!/usr/bin/env node
/**
 * RADARCharts — Living Sky asset pipeline.
 *
 * Turns the two approved master photographs into the four files the footer
 * renders:
 *
 *   scene-desktop.webp   1600x900  landscape master (static base layer)
 *   scene-mobile.webp     900x1600 portrait master  (static base layer)
 *   sky-desktop.webp     1600x900  sky-only, alpha cut on the horizon
 *   sky-mobile.webp       900x1600 sky-only, alpha cut on the horizon
 *
 * The sky layers are cut from the *same* pixels as the base, so an animated
 * sky can never invent detail that is not in the photograph. Everything below
 * the horizon (statue, stadium, highways, skyline) keeps alpha 0, which is what
 * confines cloud drift to the sky: the foreground is never overwritten, moved
 * or redrawn, because it is never part of the animated layer.
 *
 * Horizon polylines and the tower cut-out were traced against 25-50px
 * coordinate grids over each master; each sits a little above the real
 * skyline so the feathered edge stays clear of rooflines and the statue.
 *
 * Run: node scripts/living-sky-assets.mjs
 * Inputs: assets/living-sky/source-{desktop,mobile}.jpg (not served)
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC_DIR = path.join(ROOT, "assets/living-sky");
const OUT_DIR = path.join(ROOT, "public/media/living-sky");
const PREVIEW_DIR = path.join(ROOT, ".tmp-livingsky");

/** Sky boundary per image, in source pixels: [x, y] where y is the horizon. */
const SCENES = [
  {
    id: "desktop",
    source: "source-desktop.jpg",
    width: 1600,
    height: 900,
    quality: 80,
    horizon: [
      [0, 120],
      [200, 140],
      [400, 158],
      [600, 166],
      [800, 168],
      [1000, 158],
      [1200, 148],
      [1400, 133],
      [1600, 115],
    ],
    // The dark tower left of centre rises far above the skyline; keep the sky
    // layer off it so it can never drift.
    cutouts: [{ x0: 782, x1: 890, y0: 40, y1: 900, feather: 5 }],
    feather: 9,
  },
  {
    id: "mobile",
    source: "source-mobile.jpg",
    width: 900,
    height: 1600,
    quality: 76,
    horizon: [
      [0, 705],
      [150, 718],
      [300, 730],
      [450, 742],
      [600, 748],
      [750, 750],
      [900, 742],
    ],
    cutouts: [],
    feather: 10,
  },
];

function horizonAt(x, horizon) {
  for (let i = 1; i < horizon.length; i += 1) {
    const [x0, y0] = horizon[i - 1];
    const [x1, y1] = horizon[i];
    if (x <= x1) {
      const t = (x - x0) / (x1 - x0);
      return y0 + t * (y1 - y0);
    }
  }
  return horizon[horizon.length - 1][1];
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/** 8-bit alpha: 255 above the horizon, feathered to 0 below it. */
function buildAlpha(scene) {
  const { width, height, horizon, cutouts, feather } = scene;
  const alpha = Buffer.alloc(width * height, 0);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let a = clamp01((horizonAt(x, horizon) - y) / feather);
      for (const cut of cutouts) {
        // Distance outside the cut-out rectangle, measured in px.
        const dx = Math.max(cut.x0 - x, 0, x - cut.x1);
        const dy = Math.max(cut.y0 - y, 0, y - cut.y1);
        const d = Math.max(dx, dy);
        a *= clamp01(d / cut.feather);
      }
      alpha[y * width + x] = Math.round(a * 255);
    }
  }
  return alpha;
}

async function run() {
  await mkdir(OUT_DIR, { recursive: true });
  await mkdir(PREVIEW_DIR, { recursive: true });

  for (const scene of SCENES) {
    const input = path.join(SRC_DIR, scene.source);
    const meta = await sharp(input).metadata();
    if (meta.width !== scene.width || meta.height !== scene.height) {
      throw new Error(
        `${scene.id}: expected ${scene.width}x${scene.height}, got ${meta.width}x${meta.height}`,
      );
    }

    const base = sharp(input).webp({ quality: scene.quality, effort: 6 });
    await base.toFile(path.join(OUT_DIR, `scene-${scene.id}.webp`));

    const alpha = buildAlpha(scene);
    const sky = sharp(input)
      .ensureAlpha()
      .joinChannel(alpha, { raw: { width: scene.width, height: scene.height, channels: 1 } })
      .webp({ quality: scene.quality, alphaQuality: 100, effort: 6 });
    await sky.toFile(path.join(OUT_DIR, `sky-${scene.id}.webp`));

    // Verification frames (not shipped): the cut shown against magenta, so any
    // pixel that would animate over the foreground is immediately visible.
    await sharp(input)
      .ensureAlpha()
      .joinChannel(alpha, { raw: { width: scene.width, height: scene.height, channels: 1 } })
      .png()
      .toBuffer()
      .then((skyPng) =>
        sharp({
          create: {
            width: scene.width,
            height: scene.height,
            channels: 3,
            background: { r: 255, g: 0, b: 255 },
          },
        })
          .composite([{ input: skyPng }])
          .jpeg({ quality: 88 })
          .toFile(path.join(PREVIEW_DIR, `cut-${scene.id}.jpg`)),
      );

    console.log(`${scene.id}: scene + sky written`);
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
