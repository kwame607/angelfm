import type { Metadata } from "next";
import { withPlaceholder } from "@/lib/static-params";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllArticleSlugs, getArticleBySlug, getRelatedArticles, getTrendingArticles } from "@/lib/content";
import { absoluteUrl, jsonLd } from "@/lib/seo";
import { formatDate } from "@/lib/format";
import { ArticleCard } from "@/components/news/ArticleCard";
import { ArticleBody } from "@/components/news/ArticleBody";
import { ShareLinks } from "@/components/news/ShareLinks";
import { MediaFrame } from "@/components/ui/MediaFrame";
import { AdSlot } from "@/components/ads/AdSlot";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return withPlaceholder(await getAllArticleSlugs(), "slug");
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const article = await getArticleBySlug((await params).slug);
  if (!article) return {};
  return {
    title: article.seoTitle || article.title,
    description: article.seoDescription || article.excerpt,
    alternates: { canonical: `/news/${article.slug}` },
    openGraph: {
      type: "article",
      title: article.seoTitle || article.title,
      description: article.seoDescription || article.excerpt,
      publishedTime: article.publishedAt,
      ...(article.updatedAt ? { modifiedTime: article.updatedAt } : {}),
      ...(article.imageUrl ? { images: [article.imageUrl] } : {}),
    },
  };
}

export default async function ArticlePage({ params }: Props) {
  const article = await getArticleBySlug((await params).slug);
  if (!article) notFound();
  const [related, trending] = await Promise.all([getRelatedArticles(article), getTrendingArticles(4)]);
  const url = absoluteUrl(`/news/${article.slug}`);
  const structured = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title.slice(0, 110),
    description: article.seoDescription || article.excerpt,
    datePublished: article.publishedAt,
    dateModified: article.updatedAt ?? article.publishedAt,
    mainEntityOfPage: url,
    articleSection: article.category.name,
    ...(article.imageUrl ? { image: [article.imageUrl] } : {}),
    ...(article.author ? { author: { "@type": "Person", name: article.author } } : {}),
    publisher: { "@type": "Organization", name: "Angel 96.1 FM", logo: { "@type": "ImageObject", url: absoluteUrl("/brand/angel-fm-logo.jpg") } },
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structured) }} />
      <div className="grid gap-10 lg:grid-cols-[2fr_1fr]">
        <article>
          <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted">
            <Link href="/news" className="hover:underline">News</Link>
            {" / "}
            <Link href={`/news/category/${article.category.slug}`} className="hover:underline">{article.category.name}</Link>
          </nav>
          <h1 className="text-4xl font-extrabold leading-[1.05] sm:text-6xl">{article.title}</h1>
          <p className="mt-4 text-lg text-muted">{article.excerpt}</p>
          <p className="mt-5 text-sm text-muted">
            {article.author && <span>By <strong className="text-body">{article.author}</strong> · </span>}
            <time dateTime={article.publishedAt}>{formatDate(article.publishedAt)}</time>
          </p>
          {article.imageUrl && (
            <div className="mt-6">
              <MediaFrame src={article.imageUrl} alt={article.imageAlt} ratio="aspect-[16/9]" priority sizes="(min-width: 1024px) 66vw, 100vw" />
            </div>
          )}
          <ArticleBody html={article.bodyHtml} className="mx-auto mt-8 max-w-2xl" />
          <div className="mx-auto mt-10 max-w-2xl border-t border-rule pt-6">
            <ShareLinks url={url} title={article.title} />
          </div>
        </article>

        <aside className="space-y-8" aria-label="Sidebar">
          <AdSlot placement="news_article_sidebar" ratio="aspect-[4/5]" />
          {trending.length > 0 && (
            <div>
              <h2 className="mb-3 text-2xl font-extrabold">Trending</h2>
              <div className="space-y-1 rounded-3xl border border-rule bg-surface p-3">
                {trending.map((a) => (
                  <ArticleCard key={a.slug} article={a} variant="compact" />
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      {related.length > 0 && (
        <section className="mt-16" aria-labelledby="related-heading">
          <h2 id="related-heading" className="mb-6 text-3xl font-extrabold">Related stories</h2>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((a) => (
              <ArticleCard key={a.slug} article={a} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
