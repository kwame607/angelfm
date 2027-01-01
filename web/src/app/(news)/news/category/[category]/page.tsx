import type { Metadata } from "next";
import { withPlaceholder } from "@/lib/static-params";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCategories, getCategoryBySlug, getLatestArticles } from "@/lib/content";
import { CategoryRail } from "@/components/news/paper/CategoryRail";
import { StoryRow } from "@/components/news/paper/StoryRow";

type Props = { params: Promise<{ category: string }> };

export async function generateStaticParams() {
  return withPlaceholder((await getCategories()).map((c) => c.slug), "category");
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = await getCategoryBySlug((await params).category);
  if (!category) return {};
  return {
    title: `${category.name} news`,
    description: `${category.name} stories from Angel 96.1 FM.`,
    alternates: { canonical: `/news/category/${category.slug}` },
  };
}

export default async function CategoryPage({ params }: Props) {
  const slug = (await params).category;
  const [category, categories, articles] = await Promise.all([
    getCategoryBySlug(slug),
    getCategories(),
    getLatestArticles(40, slug),
  ]);
  if (!category) notFound();
  return (
    <div className="px-3 pb-6 sm:px-6 sm:pb-10">
      <div className="np-sheet mx-auto max-w-[76rem] rounded-b-[2px] px-5 pb-16 sm:px-10 lg:px-14">
        <CategoryRail categories={categories} activeSlug={category.slug} />
        <h1 className="np-display np-h-intro pb-10 pt-10 sm:pt-14">{category.name}</h1>
        {articles.length ? (
          <ol className="np-rule-t max-w-[52rem] pt-8">
            {articles.map((a) => <StoryRow key={a.slug} article={a} />)}
          </ol>
        ) : (
          <div className="np-rule-t py-12">
            <p className="np-display np-h-xl max-w-[22ch]">Nothing has been filed under {category.name} yet.</p>
            <Link href="/news" className="np-link mt-5 inline-flex min-h-11 items-center font-semibold text-accent">Read all stories</Link>
          </div>
        )}
      </div>
    </div>
  );
}
