import Image from "next/image";
import Link from "next/link";
import { MastheadDate } from "./MastheadDate";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

const sections = [
  { label: "Latest", href: "/news" },
  { label: "World", href: "/world" },
  { label: "Sports", href: "/sports" },
  { label: "Programmes", href: "/programmes" },
];

/** Newspaper-style masthead for the newsroom. The radio site is one link away. */
export function NewsMasthead() {
  return (
    <header className="px-3 pt-3 sm:px-6 sm:pt-6">
      <div className="np-sheet mx-auto max-w-[76rem] rounded-t-[2px] px-5 pt-5 sm:px-10 sm:pt-7 lg:px-14">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <MastheadDate side="left" />
          <Link href="/news" className="flex flex-col items-center gap-2 text-center" aria-label="Angel FM Newsroom, front page">
            <Image src="/brand/angel-fm-logo.jpg" alt="" width={600} height={404} priority className="h-10 w-auto rounded-[2px] sm:h-14" />
            <span className="np-display text-[1.375rem] leading-none sm:text-[2rem]">Angel FM Newsroom</span>
          </Link>
          <MastheadDate side="right" />
        </div>
        <p className="mt-3 text-center text-sm text-muted">Accra, Ghana. Reported by the team at Angel 96.1 FM.</p>

        <div className="np-rule-t mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-1 text-sm">
          <Link href="/" className="np-link inline-flex min-h-11 items-center font-semibold text-body">
            <span aria-hidden className="mr-1.5">&larr;</span> Angel 96.1 FM
          </Link>
          <nav aria-label="Newsroom sections" className="order-3 -mx-1 flex w-full items-center justify-center overflow-x-auto sm:order-none sm:mx-0 sm:w-auto">
            <ul className="flex items-center">
              {sections.map((s) => (
                <li key={s.href}>
                  <Link href={s.href} className="np-link inline-flex min-h-11 items-center whitespace-nowrap px-3 text-muted hover:text-body">
                    {s.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex items-center gap-1">
            <Link href="/listen" className="np-link inline-flex min-h-11 items-center font-semibold text-accent">Listen live</Link>
            <ThemeToggle className="!text-body hover:!bg-chip" />
          </div>
        </div>
      </div>
    </header>
  );
}
