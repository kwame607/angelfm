import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { getServerEnv, isScoresConfigured, isSupabaseConfigured } from "@/lib/env";
import { addDays, ghanaDate } from "@/lib/scores/logic.ts";
import { publishMatchReports } from "@/lib/scores/reports-store";
import { loadFixtures, loadMatchGoals } from "@/lib/scores/server";
import type { Fixture } from "@/lib/scores/types.ts";

function authorised(request: NextRequest): boolean {
  const secret = getServerEnv().CRON_SECRET;
  if (!secret) return false;
  const given = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(given), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Called on a schedule (GitHub Actions, see .github/workflows). Looks at today's and
 * yesterday's results and publishes a news story for each finished match we cover (Ghana, Black Stars, big clubs).
 */
export async function GET(request: NextRequest) {
  if (!getServerEnv().CRON_SECRET || !isSupabaseConfigured() || !isScoresConfigured()) {
    return Response.json({ error: "not_configured" }, { status: 503 });
  }
  if (!authorised(request)) return Response.json({ error: "unauthorized" }, { status: 401 });
  try {
    const today = ghanaDate(new Date());
    const fixtures: Fixture[] = [];
    for (const date of [addDays(today, -1), today]) {
      const r = await loadFixtures(date);
      if (r.state === "ok") fixtures.push(...r.data.fixtures);
    }
    return Response.json({ checked: fixtures.length, published: await publishMatchReports(fixtures, async (id) => {
        const r = await loadMatchGoals(id);
        return r.state === "ok" ? r.data : null;
      }) });
  } catch (e) {
    console.warn("[match-reports] run failed:", e instanceof Error ? e.message : e);
    return Response.json({ error: "failed" }, { status: 500 });
  }
}
