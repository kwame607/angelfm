import Image from "next/image";
import Link from "next/link";

// To use a real photo instead of an illustration, save it in web/public/home/ and change the
// `img` path below (e.g. "/home/football.jpg"). Photos are cropped to a square automatically.
const CARDS = [
  { href: "/news", title: "Latest news", sub: "Stay informed, always", img: "/home/newspaper.svg", alt: "A folded newspaper" },
  { href: "/sports", title: "Sports", sub: "Live scores and more", img: "/home/football.svg", alt: "A football" },
  { href: "/world", title: "World news", sub: "Global stories", img: "/home/globe.svg", alt: "A globe centred on Africa" },
  { href: "/programmes", title: "Programmes", sub: "Your favourite shows", img: "/home/microphone.svg", alt: "A studio microphone" },
] as const;

/** The four ways into the site, shown on the first screen. */
export function SectionCards() {
  return (
    <nav aria-label="Sections" className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
      {CARDS.map((c) => (
        <Link
          key={c.href}
          href={c.href}
          className="group flex min-h-[4.5rem] items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-2.5 pr-3 transition-colors hover:border-angel-gold/60 hover:bg-white/[0.07] md:min-h-[5rem] xl:min-h-[5.75rem] md:gap-4 md:p-3 md:pr-4"
        >
          <span className={`relative h-14 w-14 shrink-0 md:h-16 md:w-16 xl:h-[4.75rem] xl:w-[4.75rem] ${c.img.endsWith(".svg") ? "" : "overflow-hidden rounded-xl"}`}>
            {c.img.endsWith(".svg") ? (
              <Image src={c.img} alt={c.alt} fill unoptimized sizes="76px" className="object-contain transition-transform duration-500 group-hover:-rotate-3 group-hover:scale-110" />
            ) : (
              <Image src={c.img} alt={c.alt} fill sizes="76px" className="object-cover transition-transform duration-500 group-hover:scale-110" />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[0.9375rem] font-semibold leading-tight md:text-lg">{c.title}</span>
            <span className="mt-1 hidden text-sm text-on-ink-muted xl:block">{c.sub}</span>
          </span>
          <span aria-hidden className="hidden h-9 w-9 shrink-0 place-items-center rounded-full border border-angel-gold/50 text-angel-gold transition-colors group-hover:bg-angel-gold group-hover:text-ink xl:grid">
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M7 4l6 6-6 6" /></svg>
          </span>
        </Link>
      ))}
    </nav>
  );
}
