import { ScoresError } from "./types.ts";

/**
 * Thin API-Football client. Knows nothing about caching or the database: the
 * service decides when a call is allowed. The key is passed in, so this file
 * never reads the environment.
 */
export type FetchLike = (url: string, init: { headers: Record<string, string>; signal: AbortSignal }) => Promise<{
  ok: boolean; status: number; json: () => Promise<unknown>;
}>;

export interface Provider {
  /** Returns the provider's `response` array. Throws ScoresError("provider") on any failure. */
  call(path: string, params: Record<string, string>): Promise<unknown[]>;
}

export const API_FOOTBALL_BASE = "https://v3.football.api-sports.io";

export function createApiFootballProvider(opts: {
  key: string; baseUrl?: string; fetchFn?: FetchLike; timeoutMs?: number;
}): Provider {
  const base = (opts.baseUrl ?? API_FOOTBALL_BASE).replace(/\/$/, "");
  const doFetch: FetchLike = opts.fetchFn ?? ((url, init) => fetch(url, init));
  return {
    async call(path, params) {
      const url = new URL(base + path);
      for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
      let res;
      try {
        res = await doFetch(url.toString(), {
          headers: { "x-apisports-key": opts.key, accept: "application/json" },
          signal: AbortSignal.timeout(opts.timeoutMs ?? 8000),
        });
      } catch {
        throw new ScoresError("provider", "provider unreachable");
      }
      if (!res.ok) throw new ScoresError("provider", `provider HTTP ${res.status}`);
      let body: unknown;
      try { body = await res.json(); } catch { throw new ScoresError("provider", "provider sent invalid JSON"); }

      const b = (typeof body === "object" && body !== null ? body : {}) as { errors?: unknown; response?: unknown };
      // The provider reports plan/quota/key problems in an `errors` field (an object, or an array when empty).
      const errs = b.errors;
      const hasErrors = Array.isArray(errs) ? errs.length > 0 : typeof errs === "object" && errs !== null && Object.keys(errs).length > 0;
      if (hasErrors) throw new ScoresError("provider", `provider refused: ${JSON.stringify(errs).slice(0, 200)}`);
      if (!Array.isArray(b.response)) throw new ScoresError("provider", "provider response had no data");
      return b.response;
    },
  };
}
