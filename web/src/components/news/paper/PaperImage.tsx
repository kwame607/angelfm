import Image from "next/image";

/** Photo with a fixed ratio and a barely-rounded corner. Callers render text-only layouts when there is no image. */
export function PaperImage({
  src, alt, ratio, sizes, priority = false, className = "",
}: { src: string; alt: string; ratio: string; sizes: string; priority?: boolean; className?: string }) {
  return (
    <div className={`np-thumb relative w-full overflow-hidden rounded-[2px] bg-chip ${ratio} ${className}`}>
      <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover object-[50%_30%]" />
    </div>
  );
}
