"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge, Button, Icon, Notice, Spinner, TextInput, cx, inputClass } from "@/components/admin/studio-ui";

export type MediaAsset = {
  id: string;
  title: string;
  originalFilename: string;
  storageKey: string;
  deliveryUrl: string;
  mimeType: string;
  fileSize: number;
  width?: number;
  height?: number;
  alt: string;
  caption: string;
  createdAt: string;
};

type MediaLibraryResponse = {
  items: MediaAsset[];
  pagination: { page: number; pageSize: number; total: number; pageCount: number };
  maxUploadBytes?: number;
};

export function formatBytes(size: number) {
  if (!Number.isFinite(size) || size <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let value = size;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 10 || unit === 0 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}

/**
 * Upload an image through the authenticated Studio media API with progress
 * reporting. Shared by the featured-image panel, the inline-image toolbar and
 * the media library so every upload path behaves identically.
 */
export function uploadStudioMedia(
  file: File,
  meta: { title?: string; alt?: string; caption?: string },
  onProgress?: (percent: number) => void,
): Promise<MediaAsset> {
  const form = new FormData();
  form.append("file", file);
  if (meta.title) form.append("title", meta.title);
  if (meta.alt) form.append("alt", meta.alt);
  if (meta.caption) form.append("caption", meta.caption);
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", "/api/studio/media");
    request.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
    };
    request.onload = () => {
      try {
        const payload = JSON.parse(request.responseText || "{}") as { asset?: MediaAsset; error?: string };
        if (request.status >= 200 && request.status < 300 && payload.asset) {
          onProgress?.(100);
          resolve(payload.asset);
        } else {
          reject(new Error(payload.error || `Upload failed (HTTP ${request.status})`));
        }
      } catch {
        reject(new Error(`Upload failed (HTTP ${request.status})`));
      }
    };
    request.onerror = () => reject(new Error("Upload failed. Check the connection and retry."));
    request.send(form);
  });
}

const MODE_COPY: Record<"featured" | "social" | "inline", { title: string; help: string }> = {
  featured: { title: "Choose a featured image", help: "The lead image shown at the top of the article and in archive cards." },
  social: { title: "Choose a social share image", help: "Used for link previews on X, LinkedIn, WhatsApp and messengers. 1200×630 works best." },
  inline: { title: "Insert an image into the article", help: "The image is inserted at your cursor as a captioned figure." },
};

export function MediaLibraryDialog({
  mode,
  onClose,
  onSelect,
}: {
  mode: "featured" | "social" | "inline";
  onClose: () => void;
  onSelect: (asset: MediaAsset) => void;
}) {
  const [search, setSearch] = useState("");
  const [mime, setMime] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<MediaLibraryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [uploadStatus, setUploadStatus] = useState<"idle" | "uploading" | "error">("idle");
  const [uploadError, setUploadError] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const copy = MODE_COPY[mode];

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void (async () => {
        setLoading(true);
        try {
          const query = new URLSearchParams({
            page: String(page),
            pageSize: "12",
            ...Object.fromEntries(Object.entries({ search, mime }).filter(([, value]) => value)),
          });
          const response = await fetch(`/api/studio/media?${query}`, { cache: "no-store", signal: controller.signal });
          if (!response.ok) throw new Error("The media library could not be loaded.");
          setData((await response.json()) as MediaLibraryResponse);
          setError("");
        } catch (loadError) {
          if (!controller.signal.aborted) setError(loadError instanceof Error ? loadError.message : "The media library could not be loaded.");
        } finally {
          if (!controller.signal.aborted) setLoading(false);
        }
      })();
    }, 200);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [search, mime, page]);

  const handleUpload = useCallback(
    async (file: File | null | undefined) => {
      if (!file) return;
      setUploadStatus("uploading");
      setUploadProgress(0);
      setUploadError("");
      try {
        const asset = await uploadStudioMedia(file, { title: file.name }, setUploadProgress);
        setUploadStatus("idle");
        onSelect(asset);
      } catch (uploadFailure) {
        setUploadError(uploadFailure instanceof Error ? uploadFailure.message : "Upload failed");
        setUploadStatus("error");
      }
    },
    [onSelect],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label="Media library">
      <div className="mx-auto max-w-4xl border border-neutral-700 bg-neutral-950 shadow-2xl">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-800 p-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[.22em] text-neutral-500">Media library</p>
            <h2 className="mt-1 text-xl font-black uppercase tracking-tight text-neutral-100">{copy.title}</h2>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-neutral-500">{copy.help}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close media library">
            <Icon name="close" /> Close
          </Button>
        </header>

        <div className="grid gap-2 border-b border-neutral-800 p-4 sm:grid-cols-[1fr_10rem_auto]">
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
          <Button variant="primary" onClick={() => fileInputRef.current?.click()}>
            <Icon name="plus" /> Upload new
          </Button>
        </div>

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

        <div className="p-4">
          {uploadStatus === "uploading" && (
            <div className="mb-3">
              <p className="font-mono text-[10px] uppercase tracking-widest text-neutral-400">Uploading… {uploadProgress}%</p>
              <div className="mt-2 h-1 w-full bg-neutral-800">
                <div className="h-1 bg-white transition-all" style={{ width: `${uploadProgress}%` }} />
              </div>
            </div>
          )}
          {uploadStatus === "error" && (
            <Notice tone="danger" role="alert" className="mb-3">
              {uploadError}
            </Notice>
          )}
          {loading && <Spinner label="Loading media" />}
          {!loading && error && (
            <Notice tone="danger" role="alert">
              {error}
            </Notice>
          )}
          {!loading && !error && data?.items.length === 0 && (
            <div className="border border-dashed border-neutral-800 px-6 py-12 text-center">
              <p className="text-sm font-bold uppercase tracking-wide text-neutral-300">No media yet</p>
              <p className="mt-2 text-xs text-neutral-500">Upload the first image to start the library.</p>
            </div>
          )}
          {!loading && !error && data && data.items.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.items.map((asset) => (
                <figure key={asset.id} className="flex flex-col border border-neutral-800 bg-neutral-900">
                  <div className="relative aspect-[16/9] w-full bg-neutral-800">
                    <Image src={asset.deliveryUrl} alt={asset.alt || asset.title} fill sizes="(max-width: 640px) 100vw, 33vw" unoptimized className="object-cover" />
                  </div>
                  <figcaption className="flex flex-1 flex-col gap-1 p-3">
                    <strong className="truncate text-sm text-neutral-100">{asset.title || asset.originalFilename}</strong>
                    <span className="font-mono text-[9px] uppercase tracking-wider text-neutral-500">
                      {asset.mimeType} · {formatBytes(asset.fileSize)}
                      {asset.width ? ` · ${asset.width}×${asset.height}` : ""}
                    </span>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Button variant="primary" size="sm" onClick={() => onSelect(asset)}>
                        Use image
                      </Button>
                      <a
                        href={asset.deliveryUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 border border-neutral-700 px-2 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-neutral-300 hover:border-white hover:text-white"
                      >
                        <Icon name="external" className="h-3 w-3" /> Preview
                      </a>
                    </div>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </div>

        {data && data.pagination.pageCount > 1 && (
          <footer className="flex items-center justify-between border-t border-neutral-800 p-4">
            <Button size="sm" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
              Previous
            </Button>
            <Badge>
              Page {page} of {data.pagination.pageCount} · {data.pagination.total} assets
            </Badge>
            <Button size="sm" disabled={page >= data.pagination.pageCount} onClick={() => setPage((value) => value + 1)}>
              Next
            </Button>
          </footer>
        )}
      </div>
    </div>
  );
}
