"use client";

import { useState } from "react";
import { Badge, Button, Icon, cx, type IconName } from "@/components/admin/studio-ui";

export type StudioView = "dashboard" | "articles" | "media" | "music" | "charts" | "tracks" | "cutouts" | "site" | "health" | "tools";

type NavItem = { view: StudioView; label: string; icon: IconName; hint: string };
type NavGroup = { title: string; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  {
    title: "Overview",
    items: [{ view: "dashboard", label: "Dashboard", icon: "dashboard", hint: "At a glance" }],
  },
  {
    title: "Content",
    items: [
      { view: "articles", label: "Articles", icon: "article", hint: "Write and publish" },
      { view: "media", label: "Media library", icon: "media", hint: "Images" },
      { view: "tracks", label: "Track stories", icon: "track", hint: "Track editorial" },
    ],
  },
  {
    title: "RADARMusic",
    items: [
      { view: "music", label: "Release links", icon: "music", hint: "Release panels" },
      { view: "charts", label: "Charts", icon: "chart", hint: "Playlists" },
      { view: "cutouts", label: "Cutout gaps", icon: "track", hint: "Songs without cutouts" },
    ],
  },
  {
    title: "Site",
    items: [
      { view: "site", label: "Composition", icon: "site", hint: "Homepage and tickers" },
      { view: "health", label: "Health check", icon: "health", hint: "Pending issues" },
      { view: "tools", label: "Tools", icon: "tools", hint: "Migration and diagnostics" },
    ],
  },
];

const VIEW_TITLES: Record<StudioView, string> = {
  dashboard: "Dashboard",
  articles: "Articles",
  media: "Media library",
  music: "Release links",
  charts: "Charts",
  tracks: "Track stories",
  cutouts: "Cutout gaps",
  site: "Site composition",
  health: "Health check",
  tools: "Tools",
};

export function StudioShell({
  view,
  onNavigate,
  onLogout,
  children,
}: {
  view: StudioView;
  onNavigate: (view: StudioView) => void;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close the mobile drawer as part of the navigation action itself, so no
  // effect has to synchronise it after the view changes.
  const go = (next: StudioView) => {
    setMobileOpen(false);
    onNavigate(next);
  };

  const nav = (
    <nav className="flex flex-col gap-5" aria-label="Studio sections">
      {NAV_GROUPS.map((group) => (
        <div key={group.title}>
          <p className="px-3 font-mono text-[9px] uppercase tracking-[.22em] text-neutral-600">{group.title}</p>
          <ul className="mt-1.5 space-y-0.5">
            {group.items.map((item) => {
              const active = view === item.view;
              return (
                <li key={item.view}>
                  <button
                    type="button"
                    onClick={() => go(item.view)}
                    aria-current={active ? "page" : undefined}
                    className={cx(
                      "flex w-full items-center gap-2.5 border-l-2 px-3 py-2 text-left transition",
                      active
                        ? "border-white bg-neutral-800 text-white"
                        : "border-transparent text-neutral-400 hover:border-neutral-600 hover:bg-neutral-900 hover:text-neutral-100",
                    )}
                  >
                    <Icon name={item.icon} className="h-4 w-4 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold">{item.label}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      {/* Top bar */}
      <header className="sticky top-0 z-40 border-b border-neutral-800 bg-neutral-950/95 backdrop-blur">
        <div className="flex items-center justify-between gap-3 px-3 py-2.5 sm:px-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((value) => !value)}
              className="border border-neutral-700 p-2 text-neutral-300 hover:border-white hover:text-white lg:hidden"
              aria-label="Toggle navigation"
              aria-expanded={mobileOpen}
            >
              <Icon name={mobileOpen ? "close" : "menu"} />
            </button>
            <div className="flex items-baseline gap-2">
              <span className="text-sm font-black uppercase tracking-tight text-neutral-100">RADAR</span>
              <span className="font-mono text-[10px] uppercase tracking-[.22em] text-neutral-500">Studio</span>
            </div>
            <span className="hidden h-5 w-px bg-neutral-800 sm:block" aria-hidden />
            <span className="hidden text-xs text-neutral-500 sm:block">{VIEW_TITLES[view]}</span>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1.5 border border-neutral-700 px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-neutral-300 hover:border-white hover:text-white sm:inline-flex"
            >
              <Icon name="external" className="h-3 w-3" /> View site
            </a>
            <Button size="sm" variant="ghost" onClick={onLogout}>
              <Icon name="logout" className="h-3.5 w-3.5" /> Log out
            </Button>
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar - desktop */}
        <aside className="sticky top-[3.25rem] hidden h-[calc(100vh-3.25rem)] w-60 shrink-0 overflow-y-auto border-r border-neutral-800 bg-neutral-950 px-2 py-4 lg:block">
          {nav}
          <div className="mt-6 border-t border-neutral-800 px-3 pt-4">
            <Badge tone="success">Signed in</Badge>
            <p className="mt-2 text-[11px] leading-relaxed text-neutral-600">
              Changes are saved to the shared CMS. Drafts stay private until you publish.
            </p>
          </div>
        </aside>

        {/* Sidebar - mobile drawer */}
        {mobileOpen ? (
          <div className="fixed inset-0 z-30 lg:hidden">
            <button type="button" className="absolute inset-0 bg-black/70" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />
            <aside className="absolute left-0 top-[3.25rem] h-[calc(100vh-3.25rem)] w-64 overflow-y-auto border-r border-neutral-800 bg-neutral-950 px-2 py-4">
              {nav}
            </aside>
          </div>
        ) : null}

        <main className="min-w-0 flex-1 px-3 py-4 sm:px-5 sm:py-6">{children}</main>
      </div>
    </div>
  );
}
