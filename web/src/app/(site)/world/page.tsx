import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { WorldNewsList } from "@/components/world/WorldNewsList";
import { getWorldHeadlines } from "@/lib/feeds/public";

export const metadata: Metadata = {
  title: "World news",
  description: "Headlines from around the world from trusted international broadcasters, with links to read the full stories at the source.",
  alternates: { canonical: "/world" },
};

async function Headlines() {
  const items = await getWorldHeadlines(30);
  if (items.length === 0) {
    return (
      <p className="rounded-3xl border border-dashed border-rule p-8 text-center text-muted">
        World headlines will appear here soon. For the stories from our own newsroom, see <Link href="/news" className="font-semibold text-accent hover:underline">Angel News</Link>.
      </p>
    );
  }
  return (
    <>
      <WorldNewsList items={items} />
      <p className="mt-10 border-t border-rule pt-4 text-xs text-muted">Headlines and short summaries come from the sources named. Follow the links to read the full stories on their websites.</p>
    </>
  );
}

export default function WorldPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <SectionHeading title="World news" as="h1" subtitle="Headlines from international broadcasters. Our own reporting is on the News page." />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-chip" aria-hidden />}>
        <Headlines />
      </Suspense>
    </div>
  );
}
