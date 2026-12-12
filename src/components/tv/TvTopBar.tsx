"use client";

/**
 * RADARSite — TV top bar.
 *
 * The web header is a full-screen overlay menu: on a television that is a dead
 * end, because the overlay's own close affordance is a small icon in a corner
 * and the remote has no pointer to find it. This bar is the TV replacement —
 * always visible, one horizontal rail, every room reachable in one or two
 * D-pad presses, and it is the first thing focus lands on.
 *
 * It renders only in TV mode; the web header is untouched everywhere else.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { getTvServerSnapshot, getTvSnapshot, subscribeTv } from "@/lib/tv/detect";
import styles from "./TvTopBar.module.css";

const ROOMS = [
  { href: "/", label: "Home" },
  { href: "/charts", label: "Charts" },
  { href: "/radarmusic", label: "RADARMusic" },
  { href: "/releases", label: "Releases" },
  { href: "/ontheradar", label: "On the Radar" },
  { href: "/remradar", label: "remRADAR" },
  { href: "/rem", label: "REM" },
] as const;

export function TvTopBar() {
  const pathname = usePathname();

  // The TV flag is a property of the environment, not of React state: read it
  // through useSyncExternalStore so the server renders nothing and the client
  // renders the bar without a cascading setState in an effect.
  const tv = useSyncExternalStore(subscribeTv, getTvSnapshot, getTvServerSnapshot);

  if (!tv) return null;

  return (
    <nav className={styles.bar} aria-label="RADARCharts rooms" data-tv-container="topbar">
      <span className={styles.wordmark} aria-hidden="true">
        RADAR<span>Charts</span>
      </span>
      <ul className={styles.rail} data-tv-rail="topbar">
        {ROOMS.map((room) => {
          const active = room.href === "/" ? pathname === "/" : pathname.startsWith(room.href);
          return (
            <li key={room.href}>
              <Link
                href={room.href}
                className={`${styles.link} ${active ? styles.active : ""}`}
                data-tv-focusable={`nav:${room.href}`}
                aria-current={active ? "page" : undefined}
              >
                {room.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
