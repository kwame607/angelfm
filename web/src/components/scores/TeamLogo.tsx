import Image from "next/image";

/** Provider logos are already small and come from the provider's CDN, so they skip Next's optimiser. */
export function TeamLogo({ src, size = 24 }: { src: string | null; size?: number }) {
  if (!src) return <span aria-hidden className="inline-block shrink-0 rounded-full bg-chip" style={{ width: size, height: size }} />;
  return <Image src={src} alt="" width={size} height={size} unoptimized className="shrink-0 object-contain" style={{ width: size, height: size }} />;
}
