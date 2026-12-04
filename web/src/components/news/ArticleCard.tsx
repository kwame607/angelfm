import Link from "next/link";
import Image from "next/image";
import type { Article } from "@/lib/content";
import { formatDate } from "@/lib/format";
import { MediaFrame } from "@/components/ui/MediaFrame";

type Variant = "lead" | "standard" | "compact";

function Chip({ article, onDark = false }: { article: Article; onDark?: boolean }) {
  return (
    <Link
      href={`/news/category/${article.category.slug}`}
      className={`relative z-10 inline-block rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
        onDark ? "bg-white/15 text-white backdrop-blur hover:bg-white/25" : "bg-chip text-body hover:bg-rule"
      }`}
    >
      {article.category.name}
    </Link>
  );
}

export function ArticleCard({ article, variant = "standard", priority = false, headingAs: H = "h3" }: { article: Article; variant?: Variant; priority?: boolean; headingAs?: "h2" | "h3" }) {
  const href = `/news/${article.slug}`;

  if (variant === "compact") {
    return (
      <article className="group relative flex items-center gap-4 rounded-2xl p-2 transition-colors hover:bg-chip">
        {article.imageUrl && (
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-ink">
            <Image src={article.imageUrl} alt="" fill sizes="80px" className="object-cover" />
          </div>
        )}
        <div className="min-w-0">
          <H className="text-base font-bold leading-snug">
            <Link href={href} className="after:absolute after:inset-0">{article.title}</Link>
          </H>
          <p className="mt-1 text-xs text-muted">
            {article.category.name} · <time dateTime={article.publishedAt}>{formatDate(article.publishedAt)}</time>
          </p>
        </div>
      </article>
    );
  }

  if (variant === "lead" && !article.imageUrl) {
    // No photo: a text-only lead on a dark panel, like the World page, instead of an empty picture.
    return (
      <article className="group relative isolate overflow-hidden rounded-[1.75rem] bg-ink text-white">
        <div aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-angel-gold" />
        <div className="flex min-h-[15rem] flex-col justify-end p-6 sm:min-h-[18rem] sm:p-10">
          <div><Chip article={article} onDark /></div>
          <H className={`mt-3 max-w-3xl font-extrabold leading-tight ${article.title.length > 55 ? "text-2xl sm:text-4xl" : "text-3xl sm:text-5xl"}`}>
            <Link href={href} className="after:absolute after:inset-0">{article.title}</Link>
          </H>
          <p className="mt-3 max-w-2xl text-white/85 line-clamp-3 sm:text-lg">{article.excerpt}</p>
          <p className="mt-3 text-sm text-white/70">
            {article.author && <span>{article.author} · </span>}
            <time dateTime={article.publishedAt}>{formatDate(article.publishedAt)}</time>
          </p>
        </div>
      </article>
    );
  }

  if (variant === "lead") {
    return (
      <article className="group relative isolate overflow-hidden rounded-[1.75rem] bg-ink text-white">
        <MediaFrame src={article.imageUrl} alt={article.imageAlt} ratio="aspect-[4/5] sm:aspect-[16/10] lg:aspect-[16/9]" priority={priority} zoom plain className="!rounded-none"
          sizes="(min-width: 1024px) 66vw, 100vw" />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/90 from-10% via-black/55 via-40% to-transparent to-75%" />
        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8">
          <Chip article={article} onDark />
          <H className={`mt-3 max-w-3xl font-extrabold leading-tight ${article.title.length > 55 ? "text-2xl sm:text-4xl" : "text-3xl sm:text-5xl"}`}>
            <Link href={href} className="after:absolute after:inset-0">{article.title}</Link>
          </H>
          <p className="mt-3 hidden max-w-2xl text-white/85 sm:line-clamp-2">{article.excerpt}</p>
          <p className="mt-3 text-sm text-white/70">
            {article.author && <span>{article.author} · </span>}
            <time dateTime={article.publishedAt}>{formatDate(article.publishedAt)}</time>
          </p>
        </div>
      </article>
    );
  }

  return (
    <article className="group relative flex flex-col gap-4 rounded-2xl border border-rule bg-surface p-3 transition-shadow duration-300 hover:shadow-[0_14px_34px_-16px_rgba(0,0,0,0.35)]">
      {article.imageUrl ? (
        <MediaFrame src={article.imageUrl} alt={article.imageAlt} ratio="aspect-[3/2]" priority={priority} zoom
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw" />
      ) : (
        <div aria-hidden className="mx-1 mt-1 h-1 w-10 rounded-full bg-angel-gold" />
      )}
      <div className="px-1 pb-1">
        <Chip article={article} />
        <H className="mt-2.5 text-xl font-bold leading-snug">
          <Link href={href} className="after:absolute after:inset-0 group-hover:underline decoration-2 underline-offset-4">{article.title}</Link>
        </H>
        <p className={`mt-2 text-sm text-muted ${article.imageUrl ? "line-clamp-2" : "line-clamp-4"}`}>{article.excerpt}</p>
        <p className="mt-2 text-xs text-muted">
          {article.author && <span>{article.author} · </span>}
          <time dateTime={article.publishedAt}>{formatDate(article.publishedAt)}</time>
        </p>
      </div>
    </article>
  );
}
