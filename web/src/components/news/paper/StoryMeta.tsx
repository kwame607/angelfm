import Link from "next/link";
import { formatDate } from "@/lib/format";
import type { Article } from "@/lib/content";

export function CategoryLabel({ article }: { article: Article }) {
  return (
    <Link href={`/news/category/${article.category.slug}`} className="np-link relative z-10 text-sm font-semibold text-accent">
      {article.category.name}
    </Link>
  );
}

export function DateLine({ article, withAuthor = true }: { article: Article; withAuthor?: boolean }) {
  return (
    <p className="text-sm text-muted">
      <time dateTime={article.publishedAt}>{formatDate(article.publishedAt)}</time>
      {withAuthor && article.author ? <span> &middot; {article.author}</span> : null}
    </p>
  );
}
