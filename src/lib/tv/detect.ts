/**
 * RADARSite — TV environment detection.
 *
 * The same bundle ships to the phone PWA and to the Android TV shell, so the
 * 10-foot layer has to decide at runtime whether it is on a television. Three
 * independent signals, any one of which is enough:
 *
 *   1. `?tv=1` — explicit opt-in, used by the TV harness and by QA on a desktop.
 *   2. The native shell sets `window.__RADAR_TV__` before the bundle runs
 *      (MainActivity injects it for the `tv` flavour only).
 *   3. A television user-agent. Android TV WebViews report `Android TV`,
 *      `GoogleTV`, `BRAVIA`, `AFT` (Fire TV), `Leanback`, or `CrKey`.
 *
 * Deliberately NOT used: "no touch points". A TV WebView can report touch
 * support, and a desktop with a touchscreen would be misdetected.
 */

const TV_UA_PATTERN = /RADARChartsTV|Android TV|GoogleTV|Google TV|BRAVIA|AFT[A-Z]|Leanback|CrKey|SmartTV|HbbTV|NetCast|Web0S|Tizen.*TV/i;

declare global {
  interface Window {
    __RADAR_TV__?: boolean;
    __radarDpad?: (direction: "up" | "down" | "left" | "right") => boolean;
    __radarSelect?: () => boolean;
    __radarTvBack?: () => boolean;
  }
}

export function isTvEnvironment(): boolean {
  if (typeof window === "undefined") return false;

  if (window.__RADAR_TV__ === true) return true;

  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("tv") === "1") return true;
  } catch {
    // A malformed query string must never break the page.
  }

  return TV_UA_PATTERN.test(window.navigator.userAgent || "");
}

/**
 * A one-shot external store for the TV flag.
 *
 * The flag cannot be read during SSR (there is no window), so the server renders
 * `false` and the client must re-render once it knows. `useSyncExternalStore`
 * only re-renders when the store notifies — so `subscribe` notifies once, on
 * registration. That is the whole mechanism: no setState in an effect, no
 * cascading render, and the bar appears on the first client commit.
 */
let tvSnapshot: boolean | null = null;

export function getTvSnapshot(): boolean {
  if (tvSnapshot === null) tvSnapshot = isTvEnvironment();
  return tvSnapshot;
}

export function subscribeTv(onChange: () => void): () => void {
  // Tell the caller the real value as soon as it subscribes.
  queueMicrotask(onChange);
  return () => {};
}

export function getTvServerSnapshot(): boolean {
  return false;
}
