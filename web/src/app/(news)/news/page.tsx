import type { Metadata } from "next";
import Link from "next/link";
import { getCategories, getFeaturedArticle, getLatestArticles, getTrendingArticles, type Article } from "@/lib/content";
import { formatDate } from "@/lib/format";
import { AdSlot } from "@/components/ads/AdSlot";
import { CategoryRail } from "@/components/news/paper/CategoryRail";
import { PaperImage } from "@/components/news/paper/PaperImage";
import { CategoryLabel, DateLine } from "@/components/news/paper/StoryMeta";
import { StoryRow } from "@/components/news/paper/StoryRow";

export const metadata: Metadata = {
  title: "News",
  description: "The latest news from the Angel 96.1 FM newsroom in Accra, Ghana.",
  alternates: { canonical: "/news" },
};

function Headline({ article, className, as: Tag = "h2" }: { article: Article; className: string; as?: "h1" | "h2" | "h3" }) {
  return (
    <Tag className={`np-display ${className}`}>
      <Link href={`/news/${article.slug}`} className="np-link after:absolute after:inset-0">{article.title}</Link>
    </Tag>
  );
}

export default async function NewsPage() {
  const [categories, articles, featuredPick, trending] = await Promise.all([
    getCategories(), getLatestArticles(40), getFeaturedArticle(), getTrendingArticles(5),
  ]);
  const feature = featuredPick ?? articles[0];
  const others = articles.filter((a) => a.slug !== feature?.slug);
  const [a, b, c, d, ...latest] = others;

  return (
    <div className="px-3 pb-6 sm:px-6 sm:pb-10">
      <div className="np-sheet mx-auto max-w-[76rem] rounded-b-[2px] px-5 pb-12 sm:px-10 lg:px-14">
        <CategoryRail categories={categories} />

        <section aria-labelledby="intro" className="grid gap-4 pb-10 pt-10 sm:pt-14 lg:grid-cols-12 lg:items-end">
          <h1 id="intro" className="np-display np-h-intro lg:col-span-9">
            What is happening in Ghana and beyond, reported plainly.
          </h1>
          {articles[0] && (
            <p className="text-sm text-muted lg:col-span-3 lg:pb-3 lg:text-right">
              Last story filed<br />{formatDate(articles[0].publishedAt)}
            </p>
          )}
        </section>

        {!feature ? (
          <section className="np-rule-t py-16 sm:py-24" aria-live="polite">
            <p className="np-display np-h-feature max-w-[18ch]">The first story of the day is still being written.</p>
            <p className="mt-5 max-w-[52ch] text-muted">
              The newsroom has not published anything yet. In the meantime you can tune in to Angel 96.1 FM for the news on air.
            </p>
            <div className="mt-6 flex flex-wrap gap-x-6">
              <Link href="/listen" className="np-link inline-flex min-h-11 items-center font-semibold text-accent">Listen live</Link>
              <Link href="/" className="np-link inline-flex min-h-11 items-center font-semibold">Back to Angel 96.1 FM</Link>
            </div>
          </section>
        ) : (
          <>
            {/* Lead story */}
            <article className="np-story np-rule-t relative pt-8" aria-labelledby="lead-title">
              {feature.imageUrl && (
                <PaperImage src={feature.imageUrl} alt={feature.imageAlt} ratio="aspect-[4/3] sm:aspect-[16/9] lg:aspect-[2/1]" priority sizes="(min-width: 1216px) 1080px, 100vw" />
              )}
              <div className="mt-6 grid gap-5 lg:grid-cols-12 lg:gap-10">
                <div className={feature.imageUrl ? "lg:col-span-7" : "lg:col-span-8"}>
                  <CategoryLabel article={feature} />
                  <h2 id="lead-title" className="np-display np-h-feature mt-2">
                    <Link href={`/news/${feature.slug}`} className="np-link after:absolute after:inset-0">{feature.title}</Link>
                  </h2>
                </div>
                <div className={`flex flex-col justify-end ${feature.imageUrl ? "lg:col-span-5" : "lg:col-span-4"}`}>
                  {feature.excerpt && <p className="max-w-[52ch] text-[1.0625rem] leading-relaxed text-body">{feature.excerpt}</p>}
                  <div className="mt-3"><DateLine article={feature} /></div>
                  <p className="mt-3 text-sm font-semibold text-accent"><span className="np-link">Read the story</span> <span aria-hidden>&rarr;</span></p>
                </div>
              </div>
            </article>

            {/* Secondary stories: different sizes on purpose */}
            {a && (
              <section aria-label="More stories" className="np-rule-t mt-12 grid gap-10 pt-10 lg:grid-cols-12 lg:gap-0">
                <article className="np-story relative lg:col-span-5 lg:pr-8">
                  {a.imageUrl && <PaperImage src={a.imageUrl} alt={a.imageAlt} ratio="aspect-[4/5]" sizes="(min-width: 1024px) 440px, 100vw" className="mb-5" />}
                  <CategoryLabel article={a} />
                  <Headline article={a} className="np-h-xl mt-1" />
                  {a.excerpt && <p className="mt-3 line-clamp-3 max-w-[48ch] text-[0.9375rem] text-muted">{a.excerpt}</p>}
                  <div className="mt-3"><DateLine article={a} /></div>
                </article>

                {b && (
                  <article className="np-story np-rule-t relative pt-10 lg:np-rule-l lg:col-span-4 lg:np-no-rule-t lg:px-8 lg:pt-0">
                    {b.imageUrl && <PaperImage src={b.imageUrl} alt={b.imageAlt} ratio="aspect-square" sizes="(min-width: 1024px) 340px, 100vw" className="mb-5" />}
                    <CategoryLabel article={b} />
                    <Headline article={b} className="np-h-lg mt-1" />
                    {b.excerpt && <p className="mt-3 line-clamp-4 text-[0.9375rem] text-muted">{b.excerpt}</p>}
                    <div className="mt-3"><DateLine article={b} withAuthor={false} /></div>
                  </article>
                )}

                {(c || d) && (
                  <div className="np-rule-t pt-10 lg:np-rule-l lg:col-span-3 lg:np-no-rule-t lg:pl-8 lg:pt-0">
                    <ul className="flex flex-col">
                      {[c, d].filter((x): x is Article => Boolean(x)).map((s, i) => (
                        <li key={s.slug} className={`np-story relative ${i ? "np-rule-t mt-6 pt-6" : ""}`}>
                          {s.imageUrl && <PaperImage src={s.imageUrl} alt={s.imageAlt} ratio="aspect-[3/2]" sizes="(min-width: 1024px) 260px, 100vw" className="mb-4" />}
                          <CategoryLabel article={s} />
                          <Headline article={s} as="h3" className="np-h-md mt-1" />
                          <div className="mt-2"><DateLine article={s} withAuthor={false} /></div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}

            <AdSlot placement="news_list_banner" className="mt-12" />

            {/* Latest list with a rail */}
            {(latest.length > 0 || trending.length > 0) && (
              <section aria-labelledby="latest-title" className="np-rule-t mt-12 grid gap-12 pt-8 lg:grid-cols-12 lg:gap-0">
                <div className="lg:col-span-8 lg:pr-10">
                  <h2 id="latest-title" className="np-display np-h-xl mb-6">Latest news</h2>
                  {latest.length > 0 ? (
                    <ol>{latest.map((s) => <StoryRow key={s.slug} article={s} />)}</ol>
                  ) : (
                    <p className="text-muted">That is everything for now. New stories appear here as soon as they are published.</p>
                  )}
                </div>
                {trending.length > 0 && (
                  <aside aria-labelledby="trending-title" className="np-rule-t pt-8 lg:np-rule-l lg:col-span-4 lg:np-no-rule-t lg:pl-8 lg:pt-0">
                    <h2 id="trending-title" className="np-display np-h-xl mb-6">Trending</h2>
                    <ol className="space-y-5">
                      {trending.map((s, i) => (
                        <li key={s.slug} className="np-story relative flex gap-4">
                          <span aria-hidden className="np-display w-8 shrink-0 text-[2rem] leading-none text-accent tabular-nums">{i + 1}</span>
                          <div>
                            <Headline article={s} as="h3" className="np-h-sm" />
                            <div className="mt-1"><DateLine article={s} withAuthor={false} /></div>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </aside>
                )}
              </section>
            )}
          </>
        )}

        {categories.length > 0 && (
          <nav aria-labelledby="sections-title" className="np-rule-t mt-14 pt-8">
            <h2 id="sections-title" className="np-display np-h-xl">Browse by section</h2>
            <ul className="mt-5 flex flex-wrap gap-x-8 gap-y-1">
              {categories.map((c) => (
                <li key={c.slug}>
                  <Link href={`/news/category/${c.slug}`} className="np-display np-link inline-flex min-h-11 items-center text-[1.75rem] sm:text-[2.25rem]">
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </div>
  );
}
