"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Badge,
  Button,
  EmptyState,
  Icon,
  Notice,
  Select,
  Spinner,
  TextInput,
  cx,
  eyebrowClass,
  inputClass,
  statusTone,
} from "@/components/admin/studio-ui";
import { DEFAULT_TAXONOMY, type ArticleListItem, type LibraryResponse, type StudioTaxonomy } from "@/components/admin/studio-types";

type Filters = { search: string; editorialType: string; projectSection: string; magazineSubtype: string; status: string };

const EMPTY_FILTERS: Filters = { search: "", editorialType: "", projectSection: "", magazineSubtype: "", status: "" };

export function ArticlesView({
  onOpenArticle,
  onNewArticle,
  refreshKey,
  onTaxonomy,
}: {
  onOpenArticle: (id: string) => void;
  onNewArticle: () => void;
  refreshKey: number;
  onTaxonomy: (taxonomy: StudioTaxonomy) => void;
}) {
  const [library, setLibrary] = useState<LibraryResponse | null>(null);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState("date");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    const query = new URLSearchParams({
      view: "library",
      page: String(page),
      pageSize: "15",
      sort,
      ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
    });
    try {
      const response = await fetch(`/api/studio?${query}`, { cache: "no-store", signal: controller.signal });
      if (!response.ok) throw new Error("The article library could not be loaded.");
      const payload = (await response.json()) as LibraryResponse;
      setLibrary(payload);
      if (payload.taxonomy) onTaxonomy(payload.taxonomy);
      setError("");
    } catch (loadError) {
      if (controller.signal.aborted) return;
      setError(loadError instanceof Error ? loadError.message : "The article library could not be loaded.");
    } finally {
      if (abortRef.current === controller) setLoading(false);
    }
  }, [filters, page, sort, onTaxonomy]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, refreshKey]);

  const setFilter = (key: keyof Filters, value: string) => {
    setPage(1);
    setFilters((current) => ({ ...current, [key]: value }));
  };

  const taxonomy = library?.taxonomy || DEFAULT_TAXONOMY;
  const items: ArticleListItem[] = library?.items || [];
  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={eyebrowClass}>Content</p>
          <h1 className="mt-1 text-2xl font-black uppercase tracking-tight text-neutral-100">All articles</h1>
          <p className="mt-1 text-sm text-neutral-500">
            {library ? `${library.pagination.total} article${library.pagination.total === 1 ? "" : "s"}` : "Loading…"} · drafts stay private until you publish.
          </p>
        </div>
        <Button variant="primary" onClick={onNewArticle}>
          <Icon name="plus" /> New article
        </Button>
      </header>

      <div className="border border-neutral-800 bg-neutral-900 p-3">
        <div className="grid gap-2 md:grid-cols-[1fr_auto_auto_auto_auto]">
          <div className="relative">
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
            <TextInput
              className={cx(inputClass, "pl-9")}
              placeholder="Search title, slug or tag"
              value={filters.search}
              onChange={(event) => setFilter("search", event.target.value)}
              aria-label="Search articles"
            />
          </div>
          <Select value={filters.status} onChange={(event) => setFilter("status", event.target.value)} aria-label="Filter by status">
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </Select>
          <Select value={filters.editorialType} onChange={(event) => setFilter("editorialType", event.target.value)} aria-label="Filter by category">
            <option value="">All categories</option>
            {taxonomy.editorialTypes.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </Select>
          <Select value={filters.projectSection} onChange={(event) => setFilter("projectSection", event.target.value)} aria-label="Filter by project">
            <option value="">All projects</option>
            {taxonomy.projectSections.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </Select>
          <Select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort articles">
            <option value="date">Newest first</option>
            <option value="updated">Recently updated</option>
            <option value="title">Title A–Z</option>
          </Select>
        </div>
        {hasFilters ? (
          <div className="mt-2 flex items-center gap-2">
            <Button size="sm" variant="ghost" onClick={() => { setFilters(EMPTY_FILTERS); setPage(1); }}>
              Clear filters
            </Button>
          </div>
        ) : null}
      </div>

      {error ? (
        <Notice tone="danger" role="alert">
          {error}
        </Notice>
      ) : null}

      <div className="border border-neutral-800 bg-neutral-900">
        {loading ? (
          <Spinner label="Loading articles" />
        ) : items.length === 0 ? (
          <EmptyState
            title={hasFilters ? "No articles match these filters" : "No articles yet"}
            description={hasFilters ? "Try clearing the filters or searching for a different term." : "Create your first article to start the editorial archive."}
            action={
              hasFilters ? (
                <Button onClick={() => { setFilters(EMPTY_FILTERS); setPage(1); }}>Clear filters</Button>
              ) : (
                <Button variant="primary" onClick={onNewArticle}>
                  <Icon name="plus" /> New article
                </Button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[46rem] border-collapse text-left">
              <thead>
                <tr className="border-b border-neutral-800 text-[10px] uppercase tracking-widest text-neutral-500">
                  <th scope="col" className="px-4 py-2.5 font-mono font-bold">Article</th>
                  <th scope="col" className="px-3 py-2.5 font-mono font-bold">Category</th>
                  <th scope="col" className="px-3 py-2.5 font-mono font-bold">Status</th>
                  <th scope="col" className="px-3 py-2.5 font-mono font-bold">Date</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-mono font-bold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-b border-neutral-800/70 transition hover:bg-neutral-800/40">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="relative h-11 w-16 shrink-0 overflow-hidden border border-neutral-800 bg-neutral-800">
                          {item.featuredImage ? (
                            <Image src={item.featuredImage} alt="" fill sizes="64px" unoptimized className="object-cover" />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center text-neutral-600">
                              <Icon name="image" className="h-4 w-4" />
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onOpenArticle(item.id)}
                            className="block max-w-[26rem] truncate text-left text-sm font-bold text-neutral-100 hover:underline"
                          >
                            {item.title}
                          </button>
                          <span className="block truncate font-mono text-[10px] text-neutral-500">/{item.slug || "untitled"}</span>
                          {item.needsTaxonomyReview ? (
                            <span className="mt-1 inline-block font-mono text-[9px] uppercase tracking-wider text-amber-400">Taxonomy review needed</span>
                          ) : null}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs text-neutral-400">
                      {item.editorialType || "Press"}
                      {item.projectSection ? <span className="block text-[10px] text-neutral-600">{item.projectSection}</span> : null}
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={statusTone(item.status)}>{item.status}</Badge>
                    </td>
                    <td className="px-3 py-3 font-mono text-[11px] text-neutral-400">{item.date ? item.date.slice(0, 10) : "—"}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button size="sm" onClick={() => onOpenArticle(item.id)}>
                          Edit
                        </Button>
                        {item.status === "published" ? (
                          <a
                            href={`/${item.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 border border-neutral-700 px-2 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-neutral-300 hover:border-white hover:text-white"
                          >
                            <Icon name="external" className="h-3 w-3" /> View
                          </a>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {library && library.pagination.pageCount > 1 ? (
          <div className="flex items-center justify-between border-t border-neutral-800 px-4 py-3">
            <Button size="sm" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
              Previous
            </Button>
            <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-500">
              Page {page} of {library.pagination.pageCount}
            </span>
            <Button size="sm" disabled={page >= library.pagination.pageCount} onClick={() => setPage((value) => value + 1)}>
              Next
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
