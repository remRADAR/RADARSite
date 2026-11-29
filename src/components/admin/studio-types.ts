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
