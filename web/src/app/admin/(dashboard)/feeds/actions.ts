"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/lib/audit";
import { friendlyDbError, str, type ActionState } from "@/lib/admin-form";
import { rateLimit } from "@/lib/rate-limit";
import { ingestFeed } from "@/lib/feeds/ingest.ts";
import { createFeedStore } from "@/lib/feeds/store-supabase";

function refresh() {
  updateTag("world-news");
  revalidatePath("/admin/feeds");
  revalidatePath("/world");
}

export async function setFeedEnabled(_: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = z.uuid().safeParse(str(formData.get("id")));
  if (!id.success) return { error: "Unknown feed." };
  const enabled = str(formData.get("enabled")) === "true";
  const supabase = await createClient();
  const { error } = await supabase.from("news_feeds").update({ enabled }).eq("id", id.data);
  if (error) return { error: friendlyDbError(error, "feed") };
  await logAudit(admin, { action: enabled ? "feed.enable" : "feed.disable", entityType: "news_feed", entityId: id.data, summary: `${enabled ? "Switched on" : "Switched off"} “${str(formData.get("name"))}”` });
  refresh();
  return { success: enabled ? "Switched on." : "Switched off. Its headlines are hidden." };
}

export async function refreshFeedNow(_: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = z.uuid().safeParse(str(formData.get("id")));
  if (!id.success) return { error: "Unknown feed." };
  const limit = rateLimit(`feed-refresh:${admin.id}`, 6, 60_000);
  if (!limit.allowed) return { error: `Please wait ${limit.retryAfterSec} seconds before refreshing again.` };
  const { data, error } = await createAdminClient().from("news_feeds").select("id,source_key,feed_url").eq("id", id.data).single();
  if (error || !data) return { error: "Unknown feed." };
  const result = await ingestFeed({ id: data.id, sourceKey: data.source_key, feedUrl: data.feed_url }, { store: createFeedStore() });
  refresh();
  if (!result.ok) return { error: `Could not refresh: ${result.error}.` };
  if (result.saved > 0) return { success: `Fetched ${result.saved} headline${result.saved === 1 ? "" : "s"}.` };
  const s = result.stats;
  if (!s || s.total === 0) return { error: "The source answered, but its feed contained no items." };
  const why = [s.tooOld && `${s.tooOld} older than 30 days`, s.unusable && `${s.unusable} with a missing title, date or link`, s.notEnglish && `${s.notEnglish} not in English`, s.duplicates && `${s.duplicates} duplicates`].filter(Boolean).join(", ");
  return { error: `The source answered with ${s.total} items, but none could be used (${why}). If most are old, this feed has stopped updating.` };
}
