# Durable Objects free-tier quota fix — 2026-11-29

## The error

Cloudflare dashboard, account `Mailradarcharts@gmail.com`:

> **Service requests are temporarily blocked**
> You have exceeded the daily Durable Objects free tier limit of **100,000
> rows_written**. Durable Objects requests that incur rows_written will return
> errors until the limit resets on **2026-11-30 at 00:00:00 UTC**.
> Operation: `rows_written` · Operation limit: `100,000`

This is a **runtime quota block**, not a build or deploy failure. It is
**account-wide**: once one Durable Object writes more than 100,000 rows in a
UTC day, every Worker and Pages Function on the account that touches a Durable
Object starts returning errors until 00:00 UTC.

## Root cause in this repo

`cloudflare.config.ts` built the Worker with
`createWorkersResponseStoreSelfContainedConfig(...)`, and `vite.config.ts`
registered `responseStoreAdapter({ mode: "self-contained" })`.

That adapter is the **Workers Response Store**. Its metadata layer is a
**SQLite Durable Object** exported as `CacheMetadata`:

```ts
// @vinext/cloudflare/cache/config.js
exports: {
  CacheMetadata: { ...exports.durableObject({ storage: "sqlite" }), storage: "sqlite" },
  ResponseStoreBinding: exports.worker({ cache: { enabled: true } }),
}
```

On the Free plan a SQLite Durable Object counts **every row it writes** against
`rows_written`. The Response Store writes a metadata row for **every cache
admission, every ISR fill, and every revalidation** — and this site has ~20 ISR
routes (`revalidate` 60s–3600s) plus a cron-driven cache-maintenance route that
calls `revalidateTag()` / `revalidatePath()`. Each of those is a write. The
combination of ISR fills across the route tree and repeated revalidations
exhausted the 100,000-row daily budget, and the account-wide block followed.

### Proof the old config created a Durable Object

```
OLD exports: {
  "CacheMetadata": { "type": "durable-object", "storage": "sqlite" },
  "ResponseStoreBinding": { "type": "worker", "cache": { "enabled": true } }
}
OLD env keys: [ 'CACHE_BODIES', 'CACHE_METADATA', 'CF_VERSION_METADATA' ]
```

## The fix

Replace the Response Store with **Cloudflare's Workers Cache** for the response
(CDN) cache. Workers Cache is edge-managed and has **no `rows_written` budget**,
so it cannot exhaust the account-wide Durable Objects quota. It is a supported,
first-class vinext caching option (see the vinext caching guide, "Workers Cache
and KV").

### `vite.config.ts`

```diff
-import { responseStoreAdapter } from "@vinext/cloudflare/cache/response-store-adapter";
+import { workersCacheCdnAdapter } from "@vinext/cloudflare/cache/workers-cache-cdn-adapter";

 vinext({
-  cache: responseStoreAdapter({ mode: "self-contained" }),
+  cache: { cdn: workersCacheCdnAdapter() },
 }),
```

### `cloudflare.config.ts`

```diff
-import { createWorkersResponseStoreSelfContainedConfig } from "@vinext/cloudflare/cache/config";
+import { createWorkersCacheConfig } from "@vinext/cloudflare/cache/config";

-const cache = await createWorkersResponseStoreSelfContainedConfig({
-  worker: "radarsite-staging",
-  bucket: "radarsite-response-store-cache-bodies",
-});
+const cache = await createWorkersCacheConfig();
```

`createWorkersCacheConfig()` declares the `VinextCachedResponse` /
`VinextUncachedResponse` entrypoints and the `CF_VERSION_METADATA` binding, and
disables caching on the default entrypoint. It creates **no Durable Object and
no R2 cache-bodies bucket**.

### Verified result

Resolved config after the change:

```
exports: {
  "VinextCachedResponse":   { "type": "worker", "cache": { "enabled": true } },
  "VinextUncachedResponse": { "type": "worker", "cache": { "enabled": false } }
}
env keys: [ 'CF_VERSION_METADATA', 'ASSETS', 'RADARSITE_MEDIA',
            'RADARSITE_R2_TRANSPORT', 'RADAR_DB', 'DATABASE_PROVIDER' ]
durable_objects present? false
CacheMetadata present?   false
CACHE_BODIES present?    false
```

The generated deployable config
(`.cloudflare/output/v1/workers/default/worker.config.json`) contains no
`durable_objects` block and no `migrations` block.

## What this changes at runtime

- **ISR / response caching still works.** `revalidate` on the marketing routes
  is served by Workers Cache at the edge. A hit in one region does not
  guarantee a hit in another (Workers Cache is distributed, not one global
  store) — that is the documented trade-off of this adapter.
- **`revalidatePath()` / `revalidateTag()`** still purge the edge by tag, using
  Cloudflare's Free-tier purge limits (5 req/min, burst 25, shared per account).
  The cache-maintenance cron is unchanged.
- **No data cache is configured.** The app does not use `unstable_cache` or
  `"use cache"`; it only uses route-level `revalidate`, which is the response
  cache. If a persistent data cache is ever needed, add
  `kvDataAdapter()` (Workers KV — also no `rows_written` budget) rather than
  reintroducing the Response Store.

## If the deploy reports a leftover Durable Object class

If `radarsite-staging` was previously deployed **with** the Response Store, the
first deploy after this change may fail with an error that the `CacheMetadata`
class is still exported. In that case add a one-time migration to the Worker
config:

```ts
migrations: [{ tag: "v2-remove-cache-metadata", deletedClasses: ["CacheMetadata"] }],
```

Do **not** add it pre-emptively: deleting a class that was never deployed is
itself a deploy error. The deploy output will say which case applies.

## Cost

$0/month. Workers Cache, Workers KV, D1, R2 and Workers AI all have free tiers
with no card required. The only unavoidable cost is the domain registration.
