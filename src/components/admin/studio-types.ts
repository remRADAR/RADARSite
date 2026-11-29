/** Shared Studio types used by the dashboard, the article list and the editor. */

export type ArticleListItem = {
  id: string;
  sourceId?: string;
  slug: string;
  title: string;
  excerpt: string;
  status: string;
  editorialType: string;
  magazineSubtype: string;
  projectSection: string;
  needsTaxonomyReview?: boolean;
  featuredImage: string;
  date: string;
  tags: string[];
  categories: string[];
  sourceProvider: string;
};

export type EditorArticle = ArticleListItem & Record<string, unknown>;

export type LibraryResponse = {
  items: ArticleListItem[];
  pagination: { page: number; pageSize: number; total: number; pageCount: number };
  taxonomy: { editorialTypes: string[]; magazineSubtypes: string[]; projectSections: string[] };
};

export type StudioTaxonomy = LibraryResponse["taxonomy"];

/* ------------------------------------------------------------------ *
 * Bulk actions on the All Articles table
 * ------------------------------------------------------------------ */

export type BulkAction = "publish" | "archive" | "delete";

export type BulkActionResult = {
  id: string;
  title: string;
  ok: boolean;
  /** The status the article ended up in, when the action succeeded. */
  status?: "published" | "archived" | "deleted";
  /** Plain-language reason shown to the editor when the action was refused. */
  reason?: string;
};

export type BulkActionResponse = {
  applied: number;
  failed: number;
  results: BulkActionResult[];
  action: BulkAction;
  error?: string;
  code?: string;
};

export const BULK_ACTION_COPY: Record<
  BulkAction,
  { label: string; verb: string; past: string; description: string; confirm: string; tone: "primary" | "secondary" | "danger" }
> = {
  publish: {
    label: "Publish",
    verb: "publish",
    past: "published",
    description: "Makes the selected articles live on the public site straight away.",
    confirm: "Publish selected articles?",
    tone: "primary",
  },
  archive: {
    label: "Archive",
    verb: "archive",
    past: "archived",
    description: "Takes the selected articles off the public site but keeps them in the library.",
    confirm: "Archive selected articles?",
    tone: "secondary",
  },
  delete: {
    label: "Delete",
    verb: "delete",
    past: "deleted",
    description: "Permanently removes the selected articles. This cannot be undone.",
    confirm: "Delete selected articles?",
    tone: "danger",
  },
};

export const DEFAULT_TAXONOMY: StudioTaxonomy = {
  editorialTypes: ["Press", "Spotlight", "Magazine"],
  magazineSubtypes: ["Special Episode", "Magazine Episode"],
  projectSections: ["Motherland"],
};

export function emptyArticle(): EditorArticle {
  return {
    id: `local-${Date.now()}`,
    slug: "",
    title: "",
    excerpt: "",
    bodyHtml: "<p></p>",
    status: "draft",
    editorialType: "Press",
    magazineSubtype: "",
    projectSection: "",
    needsTaxonomyReview: false,
    featuredImage: "",
    featuredImageAlt: "",
    featuredImageCaption: "",
    date: new Date().toISOString().slice(0, 10),
    author: "Editorial Team, REM",
    tags: [],
    tagsApproved: [],
    tagsSuggested: [],
    categories: ["RADARArticles"],
    metaTitle: "",
    metaDescription: "",
    canonicalUrl: "",
    socialImage: "",
    noindex: false,
    focusTopic: "",
    sourceExcerpt: "",
    sourceExcerptSurface: "",
    sourceArtistName: "",
    sourceSongName: "",
    sourceReleaseName: "",
    sourceProvider: "radarsite",
  };
}

/** Human-readable word count for the body HTML. */
export function countWords(html: string) {
  const text = html.replace(/<[^>]*>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();
  return text ? text.split(" ").length : 0;
}

/** Estimated reading time at ~220 words per minute. */
export function readingMinutes(html: string) {
  return Math.max(1, Math.round(countWords(html) / 220));
}
