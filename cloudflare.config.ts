import { bindings, defineConfig, defineWorker, exports } from "cf/config";
import { createWorkersCacheConfig } from "@vinext/cloudflare/cache/config";

// Response caching is served by Cloudflare's Workers Cache on the
// VinextCachedResponse entrypoint. This replaces the Workers Response Store,
// whose SQLite Durable Object ("CacheMetadata") counted every cache write
// against the account-wide 100,000 rows_written/day Free-tier limit and
// blocked all Durable Object requests once it was exhausted.
//
// createWorkersCacheConfig() declares the cached/uncached response entrypoints
// and the version-metadata binding, and disables caching on the default
// entrypoint. It creates no Durable Object and no R2 cache-bodies bucket.
// See docs/durable-objects-quota-fix-2026-11-29.md.
const cache = await createWorkersCacheConfig();

export default defineConfig({
  worker: defineWorker({
    ...cache,
    name: "radarsite-staging",
    entrypoint: "vinext/server/fetch-handler",
    // The "CacheMetadata" Durable Object class was provisioned by the previous
    // Response Store configuration and its namespace still exists on the
    // deployed Worker. The Workers Cache configuration no longer declares it,
    // and the class is no longer exported by the code, so Cloudflare rejects
    // the deploy with `provisioned_class_missing_from_config` unless the
    // namespace is explicitly retired. This tombstone retires it once; it can
    // be removed after a successful deploy.
    exports: {
      ...cache.exports,
      CacheMetadata: exports.durableObject({ state: "deleted" }),
    },
    compatibilityDate: "2026-10-28",
    compatibilityFlags: ["nodejs_compat"],
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ...cache.env,
      ASSETS: bindings.assets(),
      RADARSITE_MEDIA: bindings.r2({ name: "radarsite-media" }),
      RADARSITE_R2_TRANSPORT: bindings.text("native"),
      RADAR_DB: bindings.d1({ name: "radarsite-studio" }),
      DATABASE_PROVIDER: bindings.text("d1"),
    },
  }),
});
