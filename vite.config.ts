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
export default defineConfig({
  plugins: [
    vinext({
      cache: {
        cdn: workersCacheCdnAdapter(),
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
