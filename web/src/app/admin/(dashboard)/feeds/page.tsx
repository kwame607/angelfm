import { connection } from "next/server";
import { FeedManager } from "@/components/admin/FeedManager";
import { PageHeader } from "@/components/admin/PageHeader";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { buildFeedRows } from "@/lib/feeds/admin-view";

export const metadata = { title: "World news" };

export default async function FeedsPage() {
  await connection(); // request-time data and clock: opt in before querying
  await requireAdmin();
  const supabase = await createClient();
  const [feeds, items] = await Promise.all([
    supabase.from("news_feeds").select("id,name,credit_text,terms_note,enabled,last_success_at,last_error").order("name"),
    supabase.from("feed_items").select("feed_id,published_at").order("published_at", { ascending: false }).limit(1000),
  ]);
  const rows = buildFeedRows(feeds.data ?? [], items.data ?? []);
  return (
    <>
      <PageHeader title="World news" description="Headlines from other publishers, shown on the World page with a link to the original. Sources are refreshed every 30 minutes. A new source is added by a developer only after its reuse terms have been checked." />
      {(feeds.error || items.error) && <p role="alert" className="mb-4 text-sm text-angel-red-dark">Could not load feeds.</p>}
      <FeedManager feeds={rows} />
    </>
  );
}
