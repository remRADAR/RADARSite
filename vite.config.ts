import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";
import { workersCacheCdnAdapter } from "@vinext/cloudflare/cache/workers-cache-cdn-adapter";

// Response caching uses Cloudflare's Workers Cache (edge) instead of the
// Workers Response Store.
//
// The Response Store adapter (responseStoreAdapter) is backed by a SQLite
// Durable Object ("CacheMetadata") that records every cache write as
// rows_written. On the Workers Free plan that budget is 100,000 rows_written
// per day and it is shared by the whole account, so ISR fills and
// revalidations across this site's routes exhausted it and Cloudflare began
// rejecting every Durable Object request on the account.
//
// Workers Cache has no rows_written budget, so this configuration cannot
// exhaust the account-wide quota. See docs/durable-objects-quota-fix-2026-11-29.md.
//
// The "CacheMetadata" Durable Object class is still live on the deployed
// Worker from the previous Response Store configuration. Cloudflare refuses a
// deploy whose uploaded code no longer exports a class that existing Durable
// Objects depend on (error 10064 / config_export_not_in_code). The old
// responseStoreAdapter injected `export { CacheMetadata, ... }` into the host
// entry; workersCacheCdnAdapter does not. We re-add that single export here so
// the bundle keeps exporting the class while the cache path itself stays on
// Workers Cache. The class is never invoked by the new cache path.
const CLOUDFLARE_WORKER_ENTRY_ID = "virtual:cloudflare/worker-entry";
const CACHE_METADATA_EXPORT =
  'export { CacheMetadata } from "@cloudflare/workers-response-store/service";';

type HostEntryTransformArgs = { code: string; id: string };
type HostEntryTransform = (args: HostEntryTransformArgs) => string | null;
type CdnAdapterOutput = {
  transformHostEntry?: HostEntryTransform;
  [key: string]: unknown;
};

function withCacheMetadataExport<T extends object>(adapter: T): T {
  const cdn = (adapter as { cdn: { output: CdnAdapterOutput; [key: string]: unknown } })
    .cdn;
  const output = cdn.output;
  const baseTransform = output.transformHostEntry;

  return {
    ...adapter,
    cdn: {
      ...cdn,
      output: {
        ...output,
        transformHostEntry(args: HostEntryTransformArgs) {
          const base = baseTransform ? baseTransform(args) : null;
          const id = args.id.charCodeAt(0) === 0 ? args.id.slice(1) : args.id;
          if (id !== CLOUDFLARE_WORKER_ENTRY_ID) return base;
          const code = base ?? args.code;
          return `${code}\n${CACHE_METADATA_EXPORT}\n`;
        },
      },
    },
  } as T;
}

export default defineConfig({
  plugins: [
    vinext({
      cache: {
        cdn: withCacheMetadataExport(workersCacheCdnAdapter()),
      },
    }),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
    }),
  ],
});
