/** Plain-anchor share links for the paper look. No third-party scripts, no tracking. */
export function PaperShare({ url, title }: { url: string; title: string }) {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  const links = [
    { label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { label: "X", href: `https://twitter.com/intent/tweet?url=${u}&text=${t}` },
    { label: "WhatsApp", href: `https://wa.me/?text=${t}%20${u}` },
  ];
  return (
    <div className="flex flex-wrap items-center gap-x-1 text-sm">
      <span className="mr-2 text-muted">Share</span>
      {links.map((l) => (
        <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer"
           className="np-link inline-flex min-h-11 items-center px-2 font-semibold text-body">
          {l.label}
        </a>
      ))}
    </div>
  );
}
