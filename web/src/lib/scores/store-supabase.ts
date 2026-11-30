import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ScoresStore } from "./service.ts";

/**
 * Cache and call counter in Supabase. The tables are private (no client
 * access at all), so this uses the server-only secret key, like the image
 * storage code does. Never import this from client code.
 */
export function createSupabaseStore(): ScoresStore {
  let client: ReturnType<typeof createAdminClient> | null = null;
  const db = () => (client ??= createAdminClient());
  const ms = (v: unknown) => (typeof v === "string" ? Date.parse(v) : null);

  return {
    async get(key) {
      const { data, error } = await db()
        .from("scores_cache").select("payload,fetched_at,last_error_at").eq("cache_key", key).maybeSingle();
      if (error) throw new Error(error.message);
      return data ? { payload: data.payload, fetchedAt: ms(data.fetched_at), lastErrorAt: ms(data.last_error_at) } : null;
    },
    async save(key, payload, at) {
      const { error } = await db().from("scores_cache").upsert({
        cache_key: key, payload, fetched_at: at.toISOString(), last_error_at: null, last_error: null,
      });
      if (error) throw new Error(error.message);
    },
    async markError(key, at, message) {
      // Only the error columns are written, so any existing good copy is kept.
      const { error } = await db().from("scores_cache").upsert({
        cache_key: key, last_error_at: at.toISOString(), last_error: message.slice(0, 300),
      });
      if (error) throw new Error(error.message);
    },
    async spendCall(day, max) {
      const { data, error } = await db().rpc("spend_api_call", { d: day, max_calls: max });
      if (error) throw new Error(error.message);
      return data === true;
    },
  };
}
