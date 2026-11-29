import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IaDetail } from "@/components/marketing/IaPages";
import { readPublishedArticleBySlug, readPublishedContent } from "@/lib/content-server";
import { articlePath, normalizeEditorialRecord } from "@/lib/editorial-normalization";
import { buildArticleJsonLd, serializeJsonLd } from "@/lib/article-schema";
import { buildPageMetadata } from "@/lib/seo";
import { ArticleSourceExcerpt } from "@/components/marketing/ArticleSourceExcerpt";
import { ArticleScrollProgress } from "@/components/motion/ArticleScrollProgress";
import { buildArticleSourceExcerpt } from "@/lib/source-excerpt";
import { articleSocialCardUrl } from "@/lib/social-card";
import { deriveEditorialTaxonomy } from "@/lib/cms-taxonomy";
import { editorialAuthorProfile } from "@/lib/editorial-authors";
export const revalidate = 3600;
// Unknown editorial slugs must be real 404s, not successful static shells with noindex metadata.
// New approved CMS slugs are resolved on demand after publishing invalidates the path.
export const dynamicParams = true;

export async function generateStaticParams() {
  const { articles } = await readPublishedContent();
  return articles.map((article) => ({ article: article.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ article: string }> }): Promise<Metadata> {
  const { article } = await params;
  const item = await readPublishedArticleBySlug(article);
  if (!item) return { title: "Article" };

  const record = normalizeEditorialRecord(item);
  // The current Radarcharts article route is canonical. Legacy dated and
  // imported source URLs redirect here and must not remain in canonical tags.
  const canonical = articlePath(record);
  const image = articleSocialCardUrl(record.slug || article);
  return buildPageMetadata({ title: record.metaTitle || record.title || "Article", description: record.metaDescription || record.excerpt, path: canonical, image, type: "article", indexable: record.noindex !== true, publishedTime: record.publishedAt || record.date, modifiedTime: typeof record.sourceModifiedAt === "string" ? record.sourceModifiedAt : typeof record.updatedAt === "string" ? record.updatedAt : undefined, authors: [editorialAuthorProfile(record).byline] });
}
export default async function ArticleDetail({ params }: { params: Promise<{ article: string }> }) {
  const { article } = await params;
  const item = await readPublishedArticleBySlug(article);
  if (!item) notFound();
  const record = normalizeEditorialRecord(item);
  const schema = buildArticleJsonLd(record);
  const excerpt = buildArticleSourceExcerpt(record);
  const isMagazine = deriveEditorialTaxonomy(item).editorialType === "Magazine";
  const { articles, magazine } = isMagazine
    ? await readPublishedContent()
    : { articles: [], magazine: [] };
  const relatedItems = isMagazine
    ? [...magazine, ...articles.filter((candidate) => deriveEditorialTaxonomy(candidate).editorialType === "Magazine")]
        .filter((candidate) => candidate.slug !== article)
        .slice(0, 6)
    : [];
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }} /><ArticleScrollProgress /><IaDetail item={item} kind={isMagazine ? "magazine" : "article"} backPath={isMagazine ? "/ontheradar/magazine" : "/ontheradar/articles"} relatedItems={relatedItems} />{!isMagazine && excerpt ? <div className="px-5 pb-16 md:px-10"><div className="mx-auto max-w-4xl"><ArticleSourceExcerpt excerpt={excerpt} /></div></div> : null}</>;
}
