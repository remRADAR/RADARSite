# Development handoff

## Current state

The `/charts` landing page renders three bundled paper-fold chart panels. Hovering unfolds a panel with its chart artwork. Clicking an unfolded artwork opens an accessible modal preview without changing the existing chart navigation links.

## Recently completed

- Added active-chart and unfolded-panel state to `ChartsPaperGrid`.
- Intercepted artwork clicks only after the matching panel unfolds.
- Added a labelled `role="dialog"` with `aria-modal`, close button, Escape handling, backdrop dismissal, focus trapping, focus restoration, and body scroll locking.
- Added zoom/reset artwork controls and an `Open full chart →` link.
- Added responsive desktop and mobile bottom-sheet modal styles.
- Added reduced-motion overrides for modal entry and artwork zoom.

## Architecture decisions

The fold component remains responsible for WebGL/canvas artwork and paper animation. The modal uses a regular bundled `<img>` so the large preview is independent of the WebGL renderer and can be zoomed with a CSS transform.

The title, CTA, and modal full-chart link continue to use the existing Next.js routes. Artwork clicks are intercepted at the paper stage only while that chart is unfolded.

## Accessibility findings

The modal has a programmatic heading label, named close control, native buttons and link, visible focus styles, keyboard Escape support, a three-control focus trap, focus restoration to the originating artwork link, and reduced-motion behavior. Artwork has descriptive alt text from the chart data.

## Verification

- `npm run typecheck` — passed.
- `npm run lint` — passed with six warnings: one intentional `no-img-element` advisory for the modal preview and five pre-existing warnings outside this feature.
- `npm run build` — passed; all `/charts` routes generated successfully.
- Production preview verified at `https://3002-ixeefh89ygankh9pwh2kh-63e4b26c.us5.manus.computer/charts`.
- Browser checks: all three panels unfolded and opened their matching modal artwork; zoom/reset changed the control state and artwork scale; Escape closed the dialog and restored focus; Tab wrapped across close, zoom, and full-chart controls; backdrop mousedown closed the dialog; console had no runtime output/errors.

## Known limitations

The modal preview intentionally uses `<img>` instead of `next/image` to preserve direct local artwork behavior and predictable transform-based zoom. Lint reports this as a performance advisory. Mobile layout was validated from the responsive CSS and production build; a separate browser viewport resize tool was not available in this session.

## Files changed

- `src/components/charts/ChartsPaperGrid.tsx`
- `src/components/charts/ChartsPaperGrid.module.css`
- `DEVELOPMENT_HANDOFF.md`

## Recommended next steps

After commit, verify the same flow on the deployed public `/charts` route once the deployment reflects the new commit.
