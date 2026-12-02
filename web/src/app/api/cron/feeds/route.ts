import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { getServerEnv, isSupabaseConfigured } from "@/lib/env";
import { ingestAll } from "@/lib/feeds/ingest.ts";
import { createFeedStore, listEnabledFeeds } from "@/lib/feeds/store-supabase";

function authorised(request: NextRequest): boolean {
  const secret = getServerEnv().CRON_SECRET;
  if (!secret) return false;
  const given = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(given), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Called on a schedule by Vercel Cron (see vercel.json). Refreshes every enabled feed. */
export async function GET(request: NextRequest) {
  if (!getServerEnv().CRON_SECRET || !isSupabaseConfigured()) return Response.json({ error: "not_configured" }, { status: 503 });
  if (!authorised(request)) return Response.json({ error: "unauthorized" }, { status: 401 });
  try {
    const results = await ingestAll(await listEnabledFeeds(), { store: createFeedStore() });
    for (const r of results) if (!r.ok) console.warn(`[feeds] ${r.feedId}: ${r.error}`);
    return Response.json({ feeds: results.length, ok: results.filter((r) => r.ok).length, saved: results.reduce((n, r) => n + r.saved, 0) });
  } catch (e) {
    console.warn("[feeds] run failed:", e instanceof Error ? e.message : e);
    return Response.json({ error: "failed" }, { status: 500 });
  }
}
