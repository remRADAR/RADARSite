# RADARSite guardian

An always-on gate that catches the failures this project has actually shipped:
a page that builds but renders an error shell, a route that 404s after a
rename, a page that silently loses its artwork, a chart that stops resolving
its playlist.

It is not a monitor that watches a dashboard. It fails the build, and it opens
an issue, so a regression cannot sit unnoticed until someone happens to look.

## What runs, and where

| | |
|---|---|
| **Script** | `scripts/guardian.mjs` (plain Node, no browser) |
| **Command** | `npm run guardian` |
| **Workflow** | `.github/workflows/guardian.yml` |
| **Schedule** | every push to `main`, every PR, and every 6 hours |

The workflow runs the project's own checks first — `npm run lint`,
`npm run typecheck`, `npm run build` — then boots the production server and
sweeps the routes it serves. On the scheduled run it additionally sweeps
`https://radarcharts.net`, so a live regression is caught even when nothing was
committed.

## What it asserts

**Every critical route** answers `200`, returns a body large enough to be a real
page (not an error shell), and contains a marker that only its real content
emits:

`/` · `/radarmusic` · `/charts` · `/remradar` · `/rem` · `/about` ·
`/about/ecosystem` · `/ontheradar` · `/motherland` · `/omajiverse`

**The moon stays on `/radarmusic`** — the landing artwork is present, and all
five star signals (Charts, Podcast, Editorials, Curated, Legacies) are still
there. This is the check that would have caught the moon losing its placement.

**Every chart page resolves its own playlist** — `/charts/top-10-radar`,
`/charts/top-100-abuja` and `/charts/the-great-wall-abuja` each link exactly one
Spotify playlist. Zero links means playlist resolution broke; two different ids
means a chart picked up someone else's playlist. Both fail.

## Running it by hand

```bash
npm run guardian                                     # against radarcharts.net
GUARDIAN_BASE_URL=http://localhost:3000 npm run guardian   # against a local build
GUARDIAN_ALLOW_FAIL=1 npm run guardian              # report, never fail the run
GUARDIAN_TIMEOUT_MS=5000 npm run guardian           # per-request timeout
```

Exit code is `0` when everything passes and `1` when any check fails, so it
drops straight into any pipeline. `GUARDIAN_ALLOW_FAIL=1` is for a deliberate
inspection — it prints the same report and exits `0`.

## When it fails

1. Read the failure line. Every check names itself and says precisely what it
   wanted: `route /charts — HTTP 500`, `route /radarmusic — missing marker
   "radar-moon-landing.png"`, `chart top-100-abuja — no Spotify playlist link
   resolved`.
2. Reproduce locally: `npm run build && npx next start --port 3000`, then
   `GUARDIAN_BASE_URL=http://127.0.0.1:3000 npm run guardian`.
3. Fix the cause, not the marker. If a page legitimately changed own its copy,
   update that route's `marker` in `scripts/guardian.mjs` **and** explain in the
   commit why the old marker was wrong — never delete a check to make it pass.
4. Re-run, then close the guardian issue.

## Adding a route

Append to `ROUTES` in `scripts/guardian.mjs`:

```js
{ path: "/new-page", marker: "some text only that page renders", why: "what this proves" },
```

Pick a marker that is real visible content, not a class name or an internal id —
the point is to prove a visitor sees the page, not that a string exists in a
bundle. For a route added to `src/lib/sitemap.ts`, add it here in the same
commit.

## Boundaries

The guardian checks what a plain HTTP client can see: status, body size, and
content markers. It does not run JavaScript, so it cannot catch a client-side
crash, a WebGL shader regression, or a broken click handler. Those need the
Playwright suites under `tests/e2e/` (`npm run test:e2e`). The guardian is the
cheap, always-on floor underneath them. Add a browser case there when the bug
only exists after hydration.
