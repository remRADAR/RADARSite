import { SpotifySyncError } from "@/lib/spotify/spotify-sync";
import type { CutoutFeed } from "@/lib/spotify/cutout-feed";

/**
 * Spotify write path — the ONLY legitimate one that exists.
 * --------------------------------------------------------
 * Spotify's Web API exposes write operations on exactly these resources:
 *   playlists (create, rename/describe, add/replace/remove items, cover image),
 *   the user library, and playback control.
 *
 * There is NO write operation for track notes, lyrics, annotations, "About the
 * Song" cards, Storyline or Behind the Lyrics. Verified against the full
 * OpenAPI schema (46 paths, see docs/SPOTIFY-CUTOUTS.md). So this module writes
 * the one thing Spotify lets us write that carries our cutouts: a public
 * RADARCharts playlist whose description names the cutout feed, kept in sync
 * with the published tracks.
 *
 * It does NOT put a note under a track in the player. Nothing that runs here can.
 *
 * Gating: every function returns `{ skipped }` and performs no network write when
 * the write credentials are absent. The env vars are:
 *   SPOTIFY_CLIENT_ID
 *   SPOTIFY_CLIENT_SECRET
 *   SPOTIFY_WRITE_REFRESH_TOKEN   (one-time OAuth consent, scopes below)
 *
 * REQUIRED SCOPES for the refresh token:
 *   playlist-modify-public  playlist-modify-private
 */

const SPOTIFY_ACCOUNTS_TOKEN_URL = "https://accounts.spotify.com/api/token";
const SPOTIFY_API_BASE = "https://api.spotify.com/v1";

export const SPOTIFY_WRITE_SCOPES = ["playlist-modify-public", "playlist-modify-private"] as const;

/** Spotify's hard limits for playlist item writes. */
export const SPOTIFY_PLAYLIST_CHUNK = 100;
export const SPOTIFY_PLAYLIST_MAX_ITEMS = 500;

export type SpotifyWriteSkip = { skipped: string };
export type SpotifyWriteResult = {
  written: true;
  playlistId: string;
  playlistUrl: string;
  trackCount: number;
  descriptionLength: number;
};

let cachedRefreshToken: { token: string; expiresAt: number } | null = null;

export function spotifyWriteCredentialsConfigured() {
  return Boolean(process.env.SPOTIFY_CLIENT_ID && process.env.SPOTIFY_CLIENT_SECRET && process.env.SPOTIFY_WRITE_REFRESH_TOKEN);
}

export function resetCachedSpotifyWriteToken() {
  cachedRefreshToken = null;
}

/**
 * The refresh token belongs to a human Spotify account that granted our scopes
 * once. Client-credentials tokens cannot write to a user's playlists, so this is
 * the only workable flow.
 */
async function getWriteAccessToken(): Promise<string> {
  const now = Date.now();
  if (cachedRefreshToken && cachedRefreshToken.expiresAt > now) return cachedRefreshToken.token;

  const clientId = process.env.SPOTIFY_CLIENT_ID ?? "";
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET ?? "";
  const refreshToken = process.env.SPOTIFY_WRITE_REFRESH_TOKEN ?? "";
  if (!clientId || !clientSecret || !refreshToken) {
    throw new SpotifySyncError("credentials", "Spotify write credentials are not configured.");
  }

  let response: Response;
  try {
    response = await fetch(SPOTIFY_ACCOUNTS_TOKEN_URL, {
      method: "POST",
      headers: {
        authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
        "content-type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refreshToken }).toString(),
      cache: "no-store",
    });
  } catch {
    throw new SpotifySyncError("unavailable", "Spotify token endpoint is unreachable.");
  }

  if (response.status === 400 || response.status === 401) {
    throw new SpotifySyncError("credentials", "Spotify rejected the write refresh token (revoked, expired, or wrong scopes).");
  }
  if (!response.ok) throw new SpotifySyncError("unavailable", `Spotify token endpoint returned ${response.status}.`);

  const payload = (await response.json().catch(() => null)) as { access_token?: unknown; expires_in?: unknown } | null;
  const token = typeof payload?.access_token === "string" ? payload.access_token : "";
  const expiresIn = typeof payload?.expires_in === "number" ? payload.expires_in : 3600;
  if (!token) throw new SpotifySyncError("credentials", "Spotify token response did not include an access token.");

  cachedRefreshToken = { token, expiresAt: now + Math.max(0, expiresIn * 1000 - 60_000) };
  return token;
}

async function spotifyWrite(path: string, init: { method: string; body?: unknown }): Promise<Response> {
  const token = await getWriteAccessToken();
  let response: Response;
  try {
    response = await fetch(`${SPOTIFY_API_BASE}${path}`, {
      method: init.method,
      headers: {
        authorization: `Bearer ${token}`,
        ...(init.body ? { "content-type": "application/json" } : {}),
      },
      ...(init.body ? { body: JSON.stringify(init.body) } : {}),
      cache: "no-store",
    });
  } catch {
    throw new SpotifySyncError("unavailable", "Spotify Web API is unreachable.");
  }
  if (response.status === 401) throw new SpotifySyncError("credentials", "Spotify rejected the write access token.");
  if (response.status === 403) throw new SpotifySyncError("forbidden", "Spotify refused the write: the refresh token lacks playlist-modify scopes, or the playlist is not owned by that account.");
  if (response.status === 429) throw new SpotifySyncError("rate-limited", "Spotify rate limit hit during write.");
  return response;
}

const MAX_DESCRIPTION = 300;

/**
 * Compose the playlist description. Spotify allows 300 chars, so this is a
 * compact, honest pointer: the cutout feed URL plus counts. It never claims the
 * notes appear in the player.
 */
export function buildPlaylistDescription(feed: CutoutFeed, feedUrl: string) {
  const base = `Song stories from RADARCharts: ${feed.counts.tracksWithCutouts} tracks with article cutouts. Full feed: ${feedUrl}`;
  return base.length <= MAX_DESCRIPTION ? base : `${base.slice(0, MAX_DESCRIPTION - 1)}…`;
}

export const RADAR_CUTOUT_PLAYLIST_NAME = "RADARCharts — Song Stories";

export type PlaylistItemWrite = {
  method: "PUT" | "POST";
  path: string;
  body: { uris: string[]; position?: number };
};

/**
 * The single source of truth for how a list of track URIs becomes playlist item
 * writes.
 *
 * Spotify semantics (this is the part that is easy to get wrong):
 *   - PUT /playlists/{id}/items REPLACES the whole playlist with the given uris.
 *     It accepts at most 100 uris and has NO `position` parameter.
 *   - POST /playlists/{id}/items APPENDS uris, optionally at `position`.
 *
 * So: <=100 uris -> exactly one PUT. >100 -> one PUT with the first 100, then a
 * POST per further chunk. Sending a second PUT would silently discard everything
 * written before it (a 150-track library would end up holding only tracks
 * 101-150). `position` is structurally impossible in a PUT body here: the PUT is
 * built as `{ uris }` and nothing else.
 *
 * >500 uris is rejected before any network call: Spotify caps a playlist at 500
 * items, so a larger feed means the feed itself is wrong and must not be
 * half-written.
 */
export function buildPlaylistItemWrites(playlistId: string, uris: string[]): PlaylistItemWrite[] {
  if (uris.length > SPOTIFY_PLAYLIST_MAX_ITEMS) {
    throw new SpotifySyncError(
      "unexpected",
      `Cutout feed has ${uris.length} tracks; Spotify playlists hold at most ${SPOTIFY_PLAYLIST_MAX_ITEMS}. Refusing to write a partial playlist.`,
    );
  }

  const path = `/playlists/${encodeURIComponent(playlistId)}/items`;

  if (!uris.length) {
    // An empty PUT clears the playlist; send it explicitly rather than skipping,
    // so removals propagate.
    return [{ method: "PUT", path, body: { uris: [] } }];
  }

  const writes: PlaylistItemWrite[] = [
    { method: "PUT", path, body: { uris: uris.slice(0, SPOTIFY_PLAYLIST_CHUNK) } },
  ];

  for (let i = SPOTIFY_PLAYLIST_CHUNK; i < uris.length; i += SPOTIFY_PLAYLIST_CHUNK) {
    const chunk = uris.slice(i, i + SPOTIFY_PLAYLIST_CHUNK);
    writes.push({ method: "POST", path, body: { uris: chunk, position: i } });
  }

  return writes;
}

/**
 * Create-or-update the RADARCharts "Song Stories" playlist and write the
 * published tracks into it.
 *
 * Deliberately conservative:
 *   - it only ever touches a playlist whose name is RADAR_CUTOUT_PLAYLIST_NAME
 *   - unless `existingPlaylistId` is supplied, it creates a new one rather than
 *     searching and risking a write to a playlist we do not own
 */
export async function syncCutoutPlaylist(
  feed: CutoutFeed,
  options: { feedUrl: string; existingPlaylistId?: string },
): Promise<SpotifyWriteResult | SpotifyWriteSkip> {
  if (!spotifyWriteCredentialsConfigured()) {
    return { skipped: "no write credentials: SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET / SPOTIFY_WRITE_REFRESH_TOKEN are not set" };
  }

  const description = buildPlaylistDescription(feed, options.feedUrl);
  let playlistId = options.existingPlaylistId?.trim() || "";

  if (!playlistId) {
    const created = await spotifyWrite("/me/playlists", {
      method: "POST",
      body: { name: RADAR_CUTOUT_PLAYLIST_NAME, description, public: true },
    });
    if (!created.ok) {
      throw new SpotifySyncError("unexpected", `Spotify playlist creation returned ${created.status}.`);
    }
    const payload = (await created.json().catch(() => null)) as { id?: unknown } | null;
    playlistId = typeof payload?.id === "string" ? payload.id : "";
    if (!playlistId) throw new SpotifySyncError("unexpected", "Spotify playlist creation did not return an id.");
  } else {
    const updated = await spotifyWrite(`/playlists/${encodeURIComponent(playlistId)}`, {
      method: "PUT",
      body: { name: RADAR_CUTOUT_PLAYLIST_NAME, description, public: true },
    });
    if (!updated.ok) throw new SpotifySyncError("unexpected", `Spotify playlist update returned ${updated.status}.`);
  }

  const uris = feed.tracks
    .map((track) => track.spotifyUri)
    .filter((uri): uri is string => typeof uri === "string" && uri.startsWith("spotify:track:"));

  // Throws before any item write when the feed exceeds Spotify's 500-item cap.
  const writes = buildPlaylistItemWrites(playlistId, uris);

  for (const write of writes) {
    const response = await spotifyWrite(write.path, { method: write.method, body: write.body });
    if (!response.ok) throw new SpotifySyncError("unexpected", `Spotify playlist items write returned ${response.status}.`);
  }

  return {
    written: true,
    playlistId,
    playlistUrl: `https://open.spotify.com/playlist/${playlistId}`,
    trackCount: uris.length,
    descriptionLength: description.length,
  };
}
