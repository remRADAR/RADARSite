"use client";
import { FormEvent, ReactNode, useEffect, useState } from "react";

export function AdminAuthGate({ children }: { children: ReactNode }) {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/studio/session", { cache: "no-store" })
      .then((response) => setAuthenticated(response.ok))
      .catch(() => setAuthenticated(false));
  }, []);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/studio", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        setError(body.error || "Unable to authenticate");
        setPassword("");
        return;
      }
      setPassword("");
      setAuthenticated(true);
    } catch {
      setError("Unable to reach Studio authentication");
    } finally {
      setBusy(false);
    }
  }

  if (authenticated === null) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-neutral-950 p-6 text-neutral-100">
        <div className="flex items-center gap-3 text-neutral-500">
          <span className="h-4 w-4 animate-spin border-2 border-neutral-700 border-t-white" aria-hidden />
          <p className="font-mono text-[10px] uppercase tracking-widest">Checking Studio access…</p>
        </div>
      </main>
    );
  }

  if (!authenticated) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-neutral-950 p-4 text-neutral-100 sm:p-6">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-baseline gap-2">
            <span className="text-lg font-black uppercase tracking-tight">RADAR</span>
            <span className="font-mono text-[10px] uppercase tracking-[.24em] text-neutral-500">Studio</span>
          </div>
          <form onSubmit={login} className="border border-neutral-800 bg-neutral-900 p-6 shadow-2xl">
            <h1 className="text-2xl font-black uppercase tracking-tight">Sign in</h1>
            <p className="mt-2 text-sm leading-relaxed text-neutral-400">
              Enter the Studio admin password to write, edit and publish articles.
            </p>
            <label className="mt-6 block">
              <span className="block text-[11px] font-semibold uppercase tracking-[.14em] text-neutral-400">Admin password</span>
              <input
                autoFocus
                required
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-2 w-full border border-neutral-700 bg-neutral-950 px-3 py-3 text-sm text-neutral-100 outline-none transition focus:border-white focus:ring-1 focus:ring-white/25"
              />
            </label>
            {error ? (
              <p role="alert" className="mt-3 border border-red-800 bg-red-950/40 px-3 py-2 text-xs text-red-200">
                {error}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={busy}
              className="mt-5 w-full bg-white px-4 py-3 font-mono text-xs font-bold uppercase tracking-widest text-black transition hover:bg-neutral-200 disabled:opacity-50"
            >
              {busy ? "Signing in…" : "Enter Studio"}
            </button>
            <p className="mt-4 text-[11px] leading-relaxed text-neutral-600">
              This area is private. Sessions last seven days on this device.
            </p>
          </form>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
