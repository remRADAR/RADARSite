# RADARSite Milestones

This ledger records verified repository work for `remRADAR/RADARSite`. It does not claim production deployment, live credentials, or provider-side state unless separately verified.

Every row below was checked against `git merge-base --is-ancestor <sha> origin/main` at the time of writing, so each commit is confirmed present on `main` rather than merely authored.

## Release 0.1.0 — documented repository release

| Milestone | Commit | Verified outcome | Status |
| --- | --- | --- | --- |
| Three ticker stacks | [`ed58ff5`](https://github.com/remRADAR/RADARSite/commit/ed58ff5) | Added reusable ticker stacks with distinct brand-logo, partner-logo, and project responsibilities. | Complete |
| Studio release health | [`caacf2f`](https://github.com/remRADAR/RADARSite/commit/caacf2f) | Repaired Studio admin behavior and added pending-issue/release-health detection. | Complete |
| Late platform discovery | [`87bc3fe`](https://github.com/remRADAR/RADARSite/commit/87bc3fe) | Added late-arriving release-platform discovery and verified-link merging against canonical releases. | Complete |
| Themed handbook and release package | [`d222be2`](https://github.com/remRADAR/RADARSite/commit/d222be2) | Added the complete static HTML wiki family, this milestone ledger, the repository-operations skill, and release metadata. | Complete |

## Editorial pipeline — image integrity and the visual editor

These milestones were completed after the 0.1.0 tag and were not previously recorded here.

| Milestone | Commit | Verified outcome | Status |
| --- | --- | --- | --- |
| Block-level inline images | [`5f0d0f02`](https://github.com/remRADAR/RADARSite/commit/5f0d0f02) | Bare `<img class="editorial-media">` elements were emitted outside a `<figure>`, so the stylesheet's `.editorial-body figure img` sizing never applied and images rendered at intrinsic size inline in the paragraph flow. Images are now block-level. | Complete |
| Idempotent figure wrapping | [`9e25eef3`](https://github.com/remRADAR/RADARSite/commit/9e25eef3) | The sanitizer wraps bare editorial images in `<figure>` and leaves already-wrapped images alone, so repeated sanitize passes never double-wrap. Verified `sanitize(sanitize(x)) === sanitize(x)`. | Complete |
| Render-time fix for stored bodies | [`f9ca6ff2`](https://github.com/remRADAR/RADARSite/commit/f9ca6ff2) | Added a CSS rule for the bare image form so bodies already stored in the content store render correctly without a data migration. | Complete |
| Visual body editor | [`a6a73089`](https://github.com/remRADAR/RADARSite/commit/a6a73089) | Added `VisualBodyEditor.tsx`, a `contentEditable` WYSIWYG with headings, inline formatting, quotes, lists, links, image upload and media-library insert. Paste is reduced to plain text so foreign markup cannot enter the body. | Complete |
| Studio wiring | [`c5e46ae2`](https://github.com/remRADAR/RADARSite/commit/c5e46ae2) | Replaced the HTML textarea in `CmsStudioPanel.tsx` with the visual editor. The canonical `bodyHtml` value is unchanged, so the sanitizer, renderer and social card keep working. | Complete |
| Social card derivative | [`38a883fc`](https://github.com/remRADAR/RADARSite/commit/38a883fc) | Generated the missing 1200×630 derivative for the David Acekeyz article and registered it in the manifest, so the card carries the featured image instead of falling back to the full-size source. | Complete |

**Known limitation:** the visual editor has not been rendered in a browser. TypeScript is not installed in the verification sandbox and `npm install` failed there, so it is unproven until `/admin` is opened. Eze's featured image remains missing: the Notion signed URL expired and the asset was never copied to R2, so it needs a manual re-upload.

## Wiki handbook — routing and publication

| Milestone | Commit | Verified outcome | Status |
| --- | --- | --- | --- |
| Wiki home at `public/wiki/` | [`af462ee`](https://github.com/remRADAR/RADARSite/commit/af462ee) | Moved the page from `docs/wiki/` to `public/wiki/index.html` and added the `/wiki` rewrite. | Complete |
| Architecture page | [`8154791`](https://github.com/remRADAR/RADARSite/commit/8154791) | Added `public/wiki/architecture.html` in the same design system, with the repo's own tokens, the RADARCharts logo, and the shared sidebar TOC. | Complete |
| Complete handbook family | [`d222be2`](https://github.com/remRADAR/RADARSite/commit/d222be2) | Grew the family to ten themed pages: home, architecture, content-and-cms, development-guide, infrastructure-and-deployment, release-and-milestones, security-and-operations, technical-decisions, troubleshooting, ai-agent-handbook. | Complete |
| Pretty URLs for every page | This commit | Only `/wiki` and `/wiki/architecture` had rewrites, so the other eight pages were reachable only at their `.html` path. `next.config.ts` now derives a rewrite per page from a single `WIKI_PAGES` list, and the list is verified to match the files on disk. | Complete |

## Release boundary

The first repository release uses the existing package version `0.1.0`. The release is a documented repository milestone, not a claim that every external platform link or production environment is live.

The themed handbook source is versioned in [`public/wiki/`](https://github.com/remRADAR/RADARSite/tree/main/public/wiki). GitHub's native wiki is enabled on the repository, but its Git repository has not been initialized, so the themed HTML family remains the canonical, reviewable build until it is.
