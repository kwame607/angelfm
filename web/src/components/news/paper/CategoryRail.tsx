import Link from "next/link";
import type { Category } from "@/lib/content";

/** Section links as plain text with a rule under the active one. Scrolls sideways on small screens. */
export function CategoryRail({ categories, activeSlug }: { categories: Category[]; activeSlug?: string }) {
  const item = (href: string, label: string, active: boolean) => (
    <li key={href} className="shrink-0">
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={`inline-flex min-h-11 items-center whitespace-nowrap border-b-2 px-3 text-[0.9375rem] transition-colors ${
          active ? "border-accent font-semibold text-body" : "border-transparent text-muted hover:text-body"
        }`}
      >
        {label}
      </Link>
    </li>
  );
  return (
    <nav aria-label="News categories" className="np-rule-t np-rule-b -mx-5 overflow-x-auto px-2 sm:-mx-10 sm:px-7 lg:-mx-14 lg:px-11 np-rail">
      <ul className="flex min-w-max items-center">
        {item("/news", "All stories", !activeSlug)}
        {categories.map((c) => item(`/news/category/${c.slug}`, c.name, c.slug === activeSlug))}
      </ul>
    </nav>
  );
}
