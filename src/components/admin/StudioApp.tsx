"use client";

import { useCallback, useState } from "react";
import { findArticleImageSlots, unresolvedImageGroups } from "@/lib/article-image-slots";
import { normalizeTagQuotes } from "@/lib/notion-image-hygiene";
import { ArticleEditor } from "@/components/admin/ArticleEditor";
import { ArticlesView } from "@/components/admin/ArticlesView";
import { DashboardView } from "@/components/admin/DashboardView";
import { MediaView } from "@/components/admin/MediaView";
import { StudioShell, type StudioView } from "@/components/admin/StudioShell";
import { Spinner } from "@/components/admin/studio-ui";
import { DEFAULT_TAXONOMY, emptyArticle, type EditorArticle, type StudioTaxonomy } from "@/components/admin/studio-types";
import { ChartsManagementStudio } from "@/components/admin/ChartsManagementStudio";
import { ReleaseLinksStudio } from "@/components/admin/ReleaseLinksStudio";
import { TrackStoryStudio } from "@/components/admin/TrackStoryStudio";
import { StudioCutoutGapsPanel } from "@/components/admin/StudioCutoutGapsPanel";
import { AdminSplitStudio } from "@/components/admin/AdminSplitStudio";
import { StudioPendingIssuesPanel } from "@/components/admin/StudioPendingIssuesPanel";
import { MigrationControlPanel } from "@/components/admin/MigrationControlPanel";

/**
 * Legacy panels keep their own headings and full-width layouts. They are
 * rendered directly inside the shell's content area so the sidebar stays put
 * and nothing is duplicated.
 */
function LegacyPanel({ children }: { children: React.ReactNode }) {
  return <div className="-mx-3 -my-4 sm:-mx-5 sm:-my-6">{children}</div>;
}

export function StudioApp() {
  const [view, setView] = useState<StudioView>("dashboard");
  const [article, setArticle] = useState<EditorArticle | null>(null);
  const [taxonomy, setTaxonomy] = useState<StudioTaxonomy>(DEFAULT_TAXONOMY);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [opening, setOpening] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleTaxonomy = useCallback((next: StudioTaxonomy) => setTaxonomy(next), []);

  const openArticle = useCallback(async (id: string) => {
    setOpening(true);
    setMessage("Opening article...");
    try {
      const response = await fetch(`/api/studio?view=article&id=${encodeURIComponent(id)}`, { cache: "no-store" });
      if (!response.ok) throw new Error("The article could not be opened.");
      const payload = (await response.json()) as { article: EditorArticle };
      setArticle({ ...payload.article, bodyHtml: normalizeTagQuotes(String(payload.article.bodyHtml || "")) });
      setMessage("");
      setView("articles");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The article could not be opened.");
    } finally {
      setOpening(false);
    }
  }, []);

  const newArticle = useCallback(() => {
    setArticle(emptyArticle());
    setMessage("New draft ready. Add a title to begin.");
    setView("articles");
  }, []);

  const update = useCallback((key: string, value: unknown) => {
    setArticle((current) => (current ? { ...current, [key]: value } : current));
  }, []);

  const save = useCallback(
    async (nextArticle: EditorArticle) => {
      if (nextArticle.status === "published") {
        const unresolved = findArticleImageSlots(nextArticle).filter((slot) => slot.status !== "resolved");
        if (unresolved.length) {
          setMessage(
            `Publish blocked: ${unresolved.length} image slot(s) across ${unresolvedImageGroups(unresolved).length} distinct reference(s) still need a stored image. Resolve them in the image checklist.`,
          );
          return;
        }
      }
      setSaving(true);
      setMessage(nextArticle.status === "published" ? "Publishing..." : "Saving draft...");
      try {
        const response = await fetch("/api/studio", {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ article: nextArticle }),
        });
        const payload = (await response.json()) as { error?: string; article?: EditorArticle };
        if (!response.ok) throw new Error(payload.error || "Save failed");
        setArticle(payload.article || nextArticle);
        setMessage(nextArticle.status === "published" ? "Published to the shared CMS." : "Draft saved to the shared CMS.");
        setRefreshKey((value) => value + 1);
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Save failed");
      } finally {
        setSaving(false);
      }
    },
    [],
  );

  const closeEditor = useCallback(() => {
    setArticle(null);
    setMessage("");
    setRefreshKey((value) => value + 1);
  }, []);

  const logout = useCallback(async () => {
    await fetch("/api/studio", { method: "DELETE" }).catch(() => null);
    window.location.reload();
  }, []);

  const navigate = useCallback((next: StudioView) => {
    setArticle(null);
    setMessage("");
    setView(next);
  }, []);

  // The editor takes over the content area but keeps the shell navigation.
  const content = (() => {
    if (view === "articles" && article) {
      return (
        <ArticleEditor
          article={article}
          taxonomy={taxonomy}
          saving={saving}
          message={message}
          onChange={update}
          onSave={(next) => void save(next)}
          onClose={closeEditor}
        />
      );
    }
    if (opening) return <Spinner label="Opening article" />;
    switch (view) {
      case "dashboard":
        return <DashboardView onOpenArticle={(id) => void openArticle(id)} onNewArticle={newArticle} onGoTo={navigate} refreshKey={refreshKey} />;
      case "articles":
        return (
          <ArticlesView
            onOpenArticle={(id) => void openArticle(id)}
            onNewArticle={newArticle}
            refreshKey={refreshKey}
            onTaxonomy={handleTaxonomy}
            onChanged={() => setRefreshKey((value) => value + 1)}
          />
        );
      case "media":
        return <MediaView />;
      case "music":
        return (
          <LegacyPanel>
            <ReleaseLinksStudio />
          </LegacyPanel>
        );
      case "charts":
        return (
          <LegacyPanel>
            <ChartsManagementStudio />
          </LegacyPanel>
        );
      case "tracks":
        return (
          <LegacyPanel>
            <TrackStoryStudio />
          </LegacyPanel>
        );
      case "cutouts":
        return (
          <LegacyPanel>
            <StudioCutoutGapsPanel />
          </LegacyPanel>
        );
      case "site":
        return (
          <LegacyPanel>
            <AdminSplitStudio />
          </LegacyPanel>
        );
      case "health":
        return (
          <LegacyPanel>
            <StudioPendingIssuesPanel />
          </LegacyPanel>
        );
      case "tools":
        return (
          <LegacyPanel>
            <MigrationControlPanel />
          </LegacyPanel>
        );
      default:
        return null;
    }
  })();

  return (
    <StudioShell view={view} onNavigate={navigate} onLogout={() => void logout()}>
      {content}
    </StudioShell>
  );
}
