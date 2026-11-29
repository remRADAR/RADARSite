"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge, Button, EmptyState, Icon, Notice, Spinner, TextInput, cx, eyebrowClass, inputClass } from "@/components/admin/studio-ui";
import { formatBytes, uploadStudioMedia, type MediaAsset } from "@/components/admin/MediaLibraryDialog";

type MediaResponse = {
  items: MediaAsset[];
  pagination: { page: number; pageSize: number; total: number; pageCount: number };
  maxUploadBytes?: number;
};

export function MediaView() {
  const [data, setData] = useState<MediaResponse | null>(null);
  const [search, setSearch] = useState("");
  const [mime, setMime] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [deletingId, setDeletingId] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams({
        page: String(page),
        pageSize: "18",
        ...Object.fromEntries(Object.entries({ search, mime }).filter(([, value]) => value)),
      });
      const response = await fetch(`/api/studio/media?${query}`, { cache: "no-store" });
      if (!response.ok) throw new Error("The media library could not be loaded.");
      setData((await response.json()) as MediaResponse);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "The media library could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [page, search, mime]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 200);
    return () => window.clearTimeout(timer);
  }, [load]);

  const handleUpload = async (file: File | null | undefined) => {
    if (!file) return;
    setUploading(true);
    setProgress(0);
    setNotice("");
    try {
      const asset = await uploadStudioMedia(file, { title: file.name }, setProgress);
      setNotice(`Uploaded ${asset.title || asset.originalFilename}.`);
      setPage(1);
      await load();
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (asset: MediaAsset) => {
    if (!window.confirm(`Delete "${asset.title || asset.originalFilename}"? This cannot be undone.`)) return;
    setDeletingId(asset.id);
    setNotice("");
    try {
      const response = await fetch(`/api/studio/media?id=${encodeURIComponent(asset.id)}`, { method: "DELETE" });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(payload.error || "The asset could not be deleted.");
      setNotice("Asset deleted.");
      await load();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "The asset could not be deleted.");
    } finally {
      setDeletingId("");
    }
  };

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={eyebrowClass}>Content</p>
          <h1 className="mt-1 text-2xl font-black uppercase tracking-tight text-neutral-100">Media library</h1>
          <p className="mt-1 text-sm text-neutral-500">
            {data ? `${data.pagination.total} image${data.pagination.total === 1 ? "" : "s"}` : "Loading…"} · every image you upload is stored permanently and can be reused in any article.
          </p>
        </div>
        <Button variant="primary" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
          <Icon name="plus" /> {uploading ? `Uploading ${progress}%` : "Upload image"}
        </Button>
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          void handleUpload(file);
        }}
      />

      <div className="grid gap-2 border border-neutral-800 bg-neutral-900 p-3 sm:grid-cols-[1fr_12rem]">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
          <TextInput
            className={cx(inputClass, "pl-9")}
            placeholder="Search by filename, title or alt text"
            value={search}
            onChange={(event) => {
              setPage(1);
              setSearch(event.target.value);
            }}
            aria-label="Search media"
          />
        </div>
        <select
          className={inputClass}
          value={mime}
          onChange={(event) => {
            setPage(1);
            setMime(event.target.value);
          }}
          aria-label="Filter by file type"
        >
          <option value="">All file types</option>
          <option value="image/jpeg">JPEG</option>
          <option value="image/png">PNG</option>
          <option value="image/webp">WebP</option>
          <option value="image/gif">GIF</option>
          <option value="image/avif">AVIF</option>
        </select>
      </div>

      {notice ? <Notice tone="success">{notice}</Notice> : null}
      {error ? (
        <Notice tone="danger" role="alert">
          {error}
        </Notice>
      ) : null}

      {loading ? (
        <Spinner label="Loading media" />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No media yet"
          description="Upload your first image. It will be available to every article in the desk."
          action={
            <Button variant="primary" onClick={() => fileInputRef.current?.click()}>
              <Icon name="plus" /> Upload image
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {data.items.map((asset) => (
            <figure key={asset.id} className="flex flex-col border border-neutral-800 bg-neutral-900">
              <div className="relative aspect-[16/9] w-full bg-neutral-800">
                <Image src={asset.deliveryUrl} alt={asset.alt || asset.title} fill sizes="(max-width: 640px) 100vw, 25vw" unoptimized className="object-cover" />
              </div>
              <figcaption className="flex flex-1 flex-col gap-1 p-3">
                <strong className="truncate text-sm text-neutral-100">{asset.title || asset.originalFilename}</strong>
                <span className="font-mono text-[9px] uppercase tracking-wider text-neutral-500">
                  {asset.mimeType} · {formatBytes(asset.fileSize)}
                  {asset.width ? ` · ${asset.width}×${asset.height}` : ""}
                </span>
                <span className="font-mono text-[9px] uppercase tracking-wider text-neutral-600">{asset.createdAt.slice(0, 10)}</span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <a
                    href={asset.deliveryUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 border border-neutral-700 px-2 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-neutral-300 hover:border-white hover:text-white"
                  >
                    <Icon name="external" className="h-3 w-3" /> Open
                  </a>
                  <Button size="sm" variant="danger" disabled={deletingId === asset.id} onClick={() => void handleDelete(asset)}>
                    {deletingId === asset.id ? "Deleting…" : "Delete"}
                  </Button>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      {data && data.pagination.pageCount > 1 ? (
        <div className="flex items-center justify-between border border-neutral-800 bg-neutral-900 px-4 py-3">
          <Button size="sm" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
            Previous
          </Button>
          <Badge>
            Page {page} of {data.pagination.pageCount}
          </Badge>
          <Button size="sm" disabled={page >= data.pagination.pageCount} onClick={() => setPage((value) => value + 1)}>
            Next
          </Button>
        </div>
      ) : null}
    </div>
  );
}
