import type { NextRequest } from "next/server";
import { loadFixtures } from "@/lib/scores/server";
import { ghanaDate, isValidDate } from "@/lib/scores/logic.ts";

const OK_CACHE = "public, s-maxage=30, stale-while-revalidate=60";

/** GET /api/scores?date=YYYY-MM-DD (defaults to today in Ghana). */
export async function GET(request: NextRequest) {
  const param = request.nextUrl.searchParams.get("date");
  const date = param ?? ghanaDate(new Date());
  if (!isValidDate(date)) return Response.json({ error: "bad_request" }, { status: 400, headers: { "cache-control": "no-store" } });

  const out = await loadFixtures(date);
  if (out.state === "ok") return Response.json(out.data, { headers: { "cache-control": OK_CACHE } });
  const status = out.state === "not_configured" ? 503 : out.code === "bad_request" ? 400 : out.code === "budget" ? 503 : 502;
  const error = out.state === "not_configured" ? "not_configured" : out.code;
  return Response.json({ error }, { status, headers: { "cache-control": "no-store" } });
}
