import type { Metadata } from "next";
import { withPlaceholder } from "@/lib/static-params";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllArticleSlugs, getArticleBySlug, getRelatedArticles } from "@/lib/content";
import { absoluteUrl, jsonLd } from "@/lib/seo";
import { formatDate } from "@/lib/format";
import { ArticleBody } from "@/components/news/ArticleBody";
import { AdSlot } from "@/components/ads/AdSlot";
import { PaperImage } from "@/components/news/paper/PaperImage";
import { PaperShare } from "@/components/news/paper/PaperShare";
import { CategoryLabel, DateLine } from "@/components/news/paper/StoryMeta";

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
  const related = await getRelatedArticles(article);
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
    <div className="px-3 pb-6 sm:px-6 sm:pb-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structured) }} />
      <div className="np-sheet mx-auto max-w-[76rem] rounded-b-[2px] px-5 pb-16 sm:px-10 lg:px-14">
        <article>
          <header className="mx-auto max-w-[56rem] pt-6 text-center sm:pt-8">
            <nav aria-label="Breadcrumb" className="text-sm text-muted">
              <ol className="flex flex-wrap items-center justify-center">
                <li><Link href="/news" className="np-link inline-flex min-h-11 items-center px-1 hover:text-body">News</Link></li>
                <li aria-hidden className="px-1">/</li>
                <li><Link href={`/news/category/${article.category.slug}`} className="np-link inline-flex min-h-11 items-center px-1 font-semibold text-accent">{article.category.name}</Link></li>
              </ol>
            </nav>
            <h1 className="np-display mt-3 text-[clamp(2.5rem,7vw,5.5rem)] leading-[1]">{article.title}</h1>
            {article.excerpt && (
              <p className="np-display mx-auto mt-5 max-w-[34ch] text-[1.375rem] italic leading-snug text-muted sm:text-[1.75rem]">{article.excerpt}</p>
            )}
          </header>

          <div className="np-rule-t np-rule-b mx-auto mt-8 flex max-w-[44rem] flex-wrap items-center justify-between gap-x-6 py-1">
            <p className="py-2 text-sm text-muted">
              {article.author && <>By <span className="font-semibold text-body">{article.author}</span> &middot; </>}
              <time dateTime={article.publishedAt}>{formatDate(article.publishedAt)}</time>
            </p>
            <PaperShare url={url} title={article.title} />
          </div>

          {article.imageUrl && (
            <figure className="mx-auto mt-8 max-w-[64rem]">
              <PaperImage src={article.imageUrl} alt={article.imageAlt} ratio="aspect-[4/3] sm:aspect-[16/9]" priority sizes="(min-width: 1216px) 1024px, 100vw" />
            </figure>
          )}

          <ArticleBody html={article.bodyHtml} className="mx-auto mt-10 max-w-[44rem]" />

          <div className="np-rule-t mx-auto mt-12 flex max-w-[44rem] flex-wrap items-center justify-between gap-x-6 pt-2">
            <Link href="/news" className="np-link inline-flex min-h-11 items-center text-sm font-semibold"><span aria-hidden className="mr-1.5">&larr;</span> Back to the newsroom</Link>
            <PaperShare url={url} title={article.title} />
          </div>
        </article>

        <AdSlot placement="news_article_sidebar" ratio="aspect-[4/5]" className="mx-auto mt-12 max-w-xs" />

        {related.length > 0 && (
          <section className="np-rule-t mt-14 pt-8" aria-labelledby="related-heading">
            <h2 id="related-heading" className="np-display np-h-xl mb-8">Related stories</h2>
            <ul className="grid gap-10 md:grid-cols-3 md:gap-0">
              {related.slice(0, 3).map((a, i) => (
                <li key={a.slug} className={`np-story relative ${i ? "np-rule-t pt-10 md:np-rule-l md:np-no-rule-t md:pl-8 md:pt-0" : "md:pr-8"} ${i === 1 ? "md:pr-8" : ""}`}>
                  {a.imageUrl && <PaperImage src={a.imageUrl} alt={a.imageAlt} ratio="aspect-[3/2]" sizes="(min-width: 768px) 340px, 100vw" className="mb-4" />}
                  <CategoryLabel article={a} />
                  <h3 className="np-display np-h-lg mt-1">
                    <Link href={`/news/${a.slug}`} className="np-link after:absolute after:inset-0">{a.title}</Link>
                  </h3>
                  <div className="mt-2"><DateLine article={a} withAuthor={false} /></div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
