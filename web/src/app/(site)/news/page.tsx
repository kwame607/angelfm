import type { Metadata } from "next";
import { getCategories, getLatestArticles } from "@/lib/content";
import { ArticleCard } from "@/components/news/ArticleCard";
import { CategoryNav } from "@/components/news/CategoryNav";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { AdSlot } from "@/components/ads/AdSlot";

export const metadata: Metadata = {
  title: "News",
  description: "The latest news from Angel 96.1 FM.",
  alternates: { canonical: "/news" },
};

export default async function NewsPage() {
  const [categories, articles] = await Promise.all([getCategories(), getLatestArticles(30)]);
  const [lead, ...rest] = articles;
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <SectionHeading title="News" subtitle="The latest from the Angel 96.1 FM newsroom." as="h1" />
      <CategoryNav categories={categories} />
      {lead ? (
        <div className="space-y-8">
          <ArticleCard article={lead} variant="lead" priority headingAs="h2" />
          <AdSlot placement="news_list_banner" />
          <div className="grid gap-8 pt-2 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((a) => (
              <ArticleCard key={a.slug} article={a} headingAs="h2" />
            ))}
          </div>
        </div>
      ) : (
        <p className="text-muted">No stories have been published yet. Please check back soon for the latest from the Angel 96.1 FM newsroom.</p>
      )}
    </div>
  );
}
