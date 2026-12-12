"use client";

/**
 * RADARSite — TV runtime.
 *
 * Mounted once in the root layout. On a television it:
 *   - sets `html[data-tv-mode="true"]` so the 10-foot CSS layer applies,
 *   - starts the spatial navigation engine,
 *   - marks every interactive element as focusable (so pages do not each have to),
 *   - wires the remote's Back button to history.back() with a sane fallback,
 *   - exposes `window.__radarDpad` for the native shell's dispatchKeyEvent path.
 *
 * On a phone or desktop it does nothing at all: no listeners, no attributes, no
 * CSS. The PWA is untouched.
 */

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { isTvEnvironment } from "@/lib/tv/detect";
import { createTvNav, type TvNav } from "@/lib/tv/tv-nav";

const INTERACTIVE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[role='button']:not([aria-disabled='true'])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

/** Give every interactive element a stable focus key and the focusable marker. */
function markFocusables(root: ParentNode = document) {
  const nodes = Array.from(root.querySelectorAll<HTMLElement>(INTERACTIVE));
  for (const el of nodes) {
    if (el.closest("[inert], [aria-hidden='true']")) continue;
    // The skip link is `sr-only`: a 1x1 clipped element. On a TV it would be the
    // first focus target and the ring would land on nothing visible.
    if (el.classList.contains("sr-only") || el.closest(".sr-only")) continue;
    if (!el.hasAttribute("data-tv-focusable")) el.setAttribute("data-tv-focusable", "");

    // A stable key: prefer an explicit one, then the href, then a text slug.
    if (!el.getAttribute("data-tv-focusable")) {
      const key =
        el.getAttribute("data-tv-key") ||
        el.getAttribute("href") ||
        el.id ||
        (el.textContent || "").trim().slice(0, 40).replace(/\s+/g, "-").toLowerCase();
      if (key) el.setAttribute("data-tv-focusable", key);
    }

    // The paper cards activate on pointer events, not click.
    if (el.classList.contains("crumple-reveal-sheet") && !el.hasAttribute("data-tv-pointer-activate")) {
      el.setAttribute("data-tv-pointer-activate", "");
    }
  }
}

export function TvRuntime() {
  const router = useRouter();

  useEffect(() => {
    if (!isTvEnvironment()) return;

    const html = document.documentElement;
    html.setAttribute("data-tv-mode", "true");

    let nav: TvNav | null = null;
    let booted = false;

    const boot = () => {
      if (booted) return;
      // The TV bar renders on the client's first commit, which can land after
      // this effect. Wait for it so focus starts on the bar, not on the page.
      if (!document.querySelector('nav[aria-label="RADARCharts rooms"]')) {
        requestAnimationFrame(boot);
        return;
      }
      booted = true;
      markFocusables();
      nav = createTvNav({
        onFocusChange: (el) => {
          // Keep the focused element clear of the overscan-safe area.
          el.scrollIntoView({ block: "nearest", inline: "nearest" });
        },
      });
      nav.start();

      // The native shell forwards D-pad presses here when the WebView's own
      // key handling is unavailable (MainActivity.dispatchKeyEvent).
      window.__radarDpad = (direction) => nav?.move(direction) ?? false;

      // OK / Enter / gamepad A. Hybrid remotes and Fire TV send several different
      // key codes for "OK"; the shell normalises them all to this one call so the
      // activation path is identical on every device.
      window.__radarSelect = () => nav?.activate() ?? false;
    };

    // Wait one frame so the first paint has laid out the focusables.
    const raf = requestAnimationFrame(boot);

    // Pages that stream content in (charts resolve live covers) add focusables
    // after boot; re-mark on mutation rather than polling.
    const observer = new MutationObserver(() => markFocusables());
    observer.observe(document.body, { childList: true, subtree: true });

    // Remote Back: leave the page, or exit to the first screen at the root.
    const onBack = () => {
      if (window.history.length > 1) {
        window.history.back();
        return true;
      }
      if (location.pathname !== "/") {
        router.push("/");
        return true;
      }
      return false;
    };
    window.__radarTvBack = onBack;

    const onKeyDown = (event: KeyboardEvent) => {
      // Android TV sends Back as Escape or as keyCode 4 (KEYCODE_BACK).
      if (event.key === "Escape" || event.keyCode === 4) {
        if (onBack()) {
          event.preventDefault();
          event.stopPropagation();
        }
      }
    };
    document.addEventListener("keydown", onKeyDown, true);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      document.removeEventListener("keydown", onKeyDown, true);
      nav?.stop();
      html.removeAttribute("data-tv-mode");
      delete window.__radarDpad;
      delete window.__radarSelect;
      delete window.__radarTvBack;
    };
  }, [router]);

  return null;
}
