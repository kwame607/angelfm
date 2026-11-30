// Checks every league in src/lib/scores/leagues.ts against your API-Football plan.
// Usage: npm run scores:check        (reads API_FOOTBALL_KEY from .env.local)
import { LEAGUES } from "../src/lib/scores/leagues.ts";

const key = process.env.API_FOOTBALL_KEY;
if (!key) { console.error("API_FOOTBALL_KEY is not set (put it in .env.local)."); process.exit(1); }
const base = process.env.API_FOOTBALL_BASE_URL || "https://v3.football.api-sports.io";

async function get(path, params = {}) {
  const res = await fetch(`${base}${path}?${new URLSearchParams(params)}`, { headers: { "x-apisports-key": key } });
  const body = await res.json().catch(() => ({}));
  return { ok: res.ok, errors: body.errors, response: Array.isArray(body.response) ? body.response : [] };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

console.log("Ghana lookup:");
const gh = await get("/leagues", { country: "Ghana" });
if (gh.errors && Object.keys(gh.errors).length) console.log("  error:", JSON.stringify(gh.errors));
for (const l of gh.response) console.log(`  ${l.league.id}  ${l.league.name} (${l.league.type})`);
if (!gh.response.length) console.log("  nothing found for Ghana on this plan");

console.log("\nConfigured leagues:");
let problems = 0;
for (const l of LEAGUES) {
  await sleep(700); // stay under the per-minute limit
  const r = await get("/leagues", { id: String(l.id) });
  const info = r.response[0];
  if (!info) { problems++; console.log(`  ✗ ${l.id}  ${l.name}: not found ${r.errors ? JSON.stringify(r.errors) : ""}`); continue; }
  const cur = info.seasons?.find((s) => s.current);
  const cov = cur?.coverage;
  const flag = cur && cov?.fixtures?.events !== undefined ? "✓" : "?";
  if (flag !== "✓") problems++;
  console.log(`  ${flag} ${l.id}  ${l.name}  →  API says "${info.league.name}" (${info.country?.name}); season ${cur?.year ?? "none current"}; standings: ${cov?.standings ?? "?"}`);
}
console.log(problems ? `\n${problems} league(s) need a look.` : "\nAll configured leagues found.");
