"use client";

import { useCallback, useEffect, useState } from "react";

type GapRow = {
  slug: string;
  title: string;
  artistName: string;
  spotifyTrackId: string | null;
  cutoutUrl: string | null;
  onSpotify: boolean;
};

type Payload = {
  checkedAt: string;
  revision: string;
  counts: { publishedTracks: number; tracksWithCutouts: number; tracksMissingCutouts: number; totalCards: number };
  gaps: GapRow[];
  summary: { total: number; onSpotify: number; notOnSpotify: number };
};

const button =
  "border border-neutral-700 px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-widest transition hover:border-white disabled:cursor-not-allowed disabled:opacity-40";

export function StudioCutoutGapsPanel() {
  const [payload, setPayload] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");

  const check = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/studio/cutout-gaps", { cache: "no-store" });
      const next = (await response.json()) as Payload & { error?: string };
      if (!response.ok) throw new Error(next.error || "Cutout gap check failed");
      setPayload(next);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Cutout gap check failed");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void check();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [check]);

  const needle = filter.trim().toLowerCase();
  const rows = (payload?.gaps ?? []).filter(
    (row) =>
      !needle ||
      row.title.toLowerCase().includes(needle) ||
      row.artistName.toLowerCase().includes(needle) ||
      row.slug.toLowerCase().includes(needle),
  );

  return (
    <section className="border-b border-neutral-800 bg-neutral-950 px-5 py-5 text-neutral-100 sm:px-8" aria-labelledby="studio-cutout-gaps-heading">
      <div className="mx-auto max-w-[1500px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[.25em] text-neutral-500">RADAR / Studio / Spotify cutouts</p>
            <h2 id="studio-cutout-gaps-heading" className="mt-2 text-2xl font-black uppercase tracking-tight">
              Cutout gaps.
            </h2>
            <p className="mt-2 max-w-3xl font-mono text-[10px] uppercase leading-relaxed tracking-wide text-neutral-500">
              Every published track that has no cutout cards yet. This is the editorial work queue: the goal is zero rows. Read live from the
              published content store, not from the last cron snapshot.
            </p>
          </div>
          <button type="button" className={button} onClick={() => void check()} disabled={loading}>
            {loading ? "Checking..." : "Run check again"}
          </button>
        </div>

        {error && (
          <p role="alert" className="mt-4 border border-red-800 bg-red-950/30 p-3 font-mono text-[10px] uppercase leading-relaxed text-red-300">
            {error}
          </p>
        )}

        {payload && !error && (
          <>
            <div className="mt-5 grid gap-2 sm:grid-cols-4">
              <div className="border border-neutral-800 p-3">
                <p className="font-mono text-[9px] uppercase text-neutral-500">Published tracks</p>
                <strong className="mt-1 block text-2xl">{payload.counts.publishedTracks}</strong>
              </div>
              <div className="border border-emerald-900 p-3">
                <p className="font-mono text-[9px] uppercase text-emerald-400">With cutouts</p>
                <strong className="mt-1 block text-2xl text-emerald-300">{payload.counts.tracksWithCutouts}</strong>
              </div>
              <div className="border border-yellow-900 p-3">
                <p className="font-mono text-[9px] uppercase text-yellow-400">Missing cutouts</p>
                <strong className="mt-1 block text-2xl text-yellow-300">{payload.summary.total}</strong>
              </div>
              <div className="border border-neutral-800 p-3">
                <p className="font-mono text-[9px] uppercase text-neutral-500">Total cards</p>
                <strong className="mt-1 block text-2xl">{payload.counts.totalCards}</strong>
              </div>
            </div>

            {payload.summary.notOnSpotify > 0 && (
              <p className="mt-3 border border-sky-800 bg-sky-950/20 p-3 font-mono text-[10px] uppercase leading-relaxed text-sky-300">
                {payload.summary.notOnSpotify} of these have no Spotify track id, so they cannot enter the playlist at all until one is added.
              </p>
            )}

            {payload.gaps.length === 0 ? (
              <p className="mt-4 border border-emerald-800 bg-emerald-950/20 p-3 font-mono text-[10px] uppercase text-emerald-300">
                No gaps. Every published track has at least one cutout.
              </p>
            ) : (
              <>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <input
                    type="search"
                    value={filter}
                    onChange={(event) => setFilter(event.target.value)}
                    placeholder="Filter by title, artist or slug"
                    aria-label="Filter cutout gaps"
                    className="w-full max-w-sm border border-neutral-700 bg-neutral-900 px-3 py-2 font-mono text-[11px] text-neutral-100 placeholder:text-neutral-600 focus:border-white focus:outline-none"
                  />
                  <span className="font-mono text-[9px] uppercase text-neutral-600">
                    {rows.length} of {payload.gaps.length} shown
                  </span>
                </div>

                <div className="mt-3 overflow-x-auto border border-neutral-800">
                  <table className="w-full min-w-[720px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-neutral-800 bg-neutral-900/60">
                        <th className="px-3 py-2 font-mono text-[9px] uppercase tracking-widest text-neutral-500">Track</th>
                        <th className="px-3 py-2 font-mono text-[9px] uppercase tracking-widest text-neutral-500">Artist</th>
                        <th className="px-3 py-2 font-mono text-[9px] uppercase tracking-widest text-neutral-500">Slug</th>
                        <th className="px-3 py-2 font-mono text-[9px] uppercase tracking-widest text-neutral-500">Spotify</th>
                        <th className="px-3 py-2 font-mono text-[9px] uppercase tracking-widest text-neutral-500">Open</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.slug} className="border-b border-neutral-900 last:border-0 hover:bg-neutral-900/40">
                          <td className="px-3 py-2 text-[13px] font-semibold">{row.title}</td>
                          <td className="px-3 py-2 text-[12px] text-neutral-400">{row.artistName}</td>
                          <td className="px-3 py-2 font-mono text-[10px] text-neutral-500">{row.slug}</td>
                          <td className="px-3 py-2">
                            {row.onSpotify ? (
                              <span className="border border-emerald-800 bg-emerald-950/30 px-2 py-0.5 font-mono text-[9px] uppercase text-emerald-300">
                                linked
                              </span>
                            ) : (
                              <span className="border border-sky-800 bg-sky-950/30 px-2 py-0.5 font-mono text-[9px] uppercase text-sky-300">
                                no id
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            {row.cutoutUrl ? (
                              <a
                                href={row.cutoutUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-mono text-[10px] uppercase tracking-widest text-neutral-300 underline decoration-neutral-700 underline-offset-2 hover:text-white"
                              >
                                Track page
                              </a>
                            ) : (
                              <span className="font-mono text-[10px] text-neutral-600">&mdash;</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            <p className="mt-4 font-mono text-[9px] uppercase text-neutral-600">
              Last checked {new Date(payload.checkedAt).toLocaleString()} &middot; feed revision {payload.revision.slice(0, 12)}
            </p>
          </>
        )}
      </div>
    </section>
  );
}
