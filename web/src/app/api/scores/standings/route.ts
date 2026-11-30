import type { NextRequest } from "next/server";
import { loadStandings } from "@/lib/scores/server";

/** GET /api/scores/standings?league=570 */
export async function GET(request: NextRequest) {
  const league = Number(request.nextUrl.searchParams.get("league"));
  if (!Number.isInteger(league) || league <= 0) {
    return Response.json({ error: "bad_request" }, { status: 400, headers: { "cache-control": "no-store" } });
  }
  const out = await loadStandings(league);
  if (out.state === "ok") return Response.json(out.data, { headers: { "cache-control": "public, s-maxage=300, stale-while-revalidate=600" } });
  const status = out.state === "not_configured" ? 503 : out.code === "bad_request" ? 400 : out.code === "budget" ? 503 : 502;
  const error = out.state === "not_configured" ? "not_configured" : out.code;
  return Response.json({ error }, { status, headers: { "cache-control": "no-store" } });
}
