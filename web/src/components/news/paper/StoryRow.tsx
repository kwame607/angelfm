import Link from "next/link";
import type { Article } from "@/lib/content";
import { PaperImage } from "./PaperImage";
import { CategoryLabel, DateLine } from "./StoryMeta";

/** One entry in a latest-news list: text on the left, thumbnail on the right when there is one. */
export function StoryRow({ article }: { article: Article }) {
  return (
    <li className="np-story np-rule-t relative py-6 first:np-no-rule-t first:pt-0">
      <div className={`grid gap-4 ${article.imageUrl ? "grid-cols-[1fr_7.5rem] sm:grid-cols-[1fr_11rem]" : ""}`}>
        <div className="min-w-0">
          <CategoryLabel article={article} />
          <h3 className="np-display np-h-lg mt-1">
            <Link href={`/news/${article.slug}`} className="np-link after:absolute after:inset-0">{article.title}</Link>
          </h3>
          {article.excerpt && <p className="mt-2 line-clamp-2 max-w-[60ch] text-[0.9375rem] text-muted">{article.excerpt}</p>}
          <div className="mt-2"><DateLine article={article} /></div>
        </div>
        {article.imageUrl && (
          <PaperImage src={article.imageUrl} alt={article.imageAlt} ratio="aspect-[4/3] self-start" sizes="(min-width: 640px) 176px, 120px" />
        )}
      </div>
    </li>
  );
}
