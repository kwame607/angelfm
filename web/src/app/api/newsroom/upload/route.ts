import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { getServerEnv } from "@/lib/env";
import { rateLimit } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { isStorageConfigured, putObject, deleteObject } from "@/lib/storage";
import { buildObjectKey } from "@/lib/r2/keys";
import { ImageRejectedError, MAX_UPLOAD_BYTES, processImage } from "@/lib/media/process-image";

/**
 * Picture upload for the newsroom Claude connection (mcp/). It does exactly what
 * Admin -> Media does (check the file by its content, shrink it, store it, add it
 * to the media library) and nothing more: it can only ADD images, never delete or
 * replace them. It is protected by NEWSROOM_UPLOAD_TOKEN, which is separate from
 * every other key, so it can be reset on its own.
 */

function authorised(request: NextRequest): boolean {
  const token = getServerEnv().NEWSROOM_UPLOAD_TOKEN;
  if (!token) return false;
  const a = Buffer.from(request.headers.get("authorization") ?? ""), b = Buffer.from(`Bearer ${token}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

const json = (body: Record<string, unknown>, status: number) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function POST(request: NextRequest) {
  if (!getServerEnv().NEWSROOM_UPLOAD_TOKEN) return json({ error: "not_configured" }, 503);
  if (!authorised(request)) return json({ error: "unauthorized" }, 401);
  if (!isStorageConfigured()) return json({ error: "File storage is not set up on the site yet." }, 503);
  if (!rateLimit("newsroom-upload", 30, 10 * 60_000).allowed) return json({ error: "Too many uploads in a short time. Wait a few minutes." }, 429);

  let form: FormData;
  try { form = await request.formData(); } catch { return json({ error: "Expected a form upload." }, 400); }
  const file = form.get("file");
  if (!(file instanceof File)) return json({ error: "No file received." }, 400);
  if (file.size > MAX_UPLOAD_BYTES) return json({ error: "The file is larger than 5 MB." }, 413);
  const altRaw = form.get("alt_text");
  const alt = (typeof altRaw === "string" ? altRaw : "").trim().slice(0, 300);
  const folderRaw = form.get("folder");
  const folder = (["news", "presenters", "programmes", "ads", "general"] as const).find((f) => f === folderRaw) ?? "news";

  let processed;
  try {
    processed = await processImage(Buffer.from(await file.arrayBuffer()));
  } catch (e) {
    if (e instanceof ImageRejectedError) return json({ error: e.message }, 422);
    console.error("[newsroom-upload] processing failed:", e);
    return json({ error: "The image could not be processed." }, 422);
  }

  const key = buildObjectKey(folder, file.name, processed.extension);
  let publicUrl: string;
  try {
    publicUrl = await putObject(key, processed.buffer, processed.mimeType);
  } catch (e) {
    console.error("[newsroom-upload] storage failed:", e);
    return json({ error: "The file could not be stored. Try again." }, 502);
  }

  const db = createAdminClient();
  const { data, error } = await db.from("media").insert({
    object_key: key, public_url: publicUrl, filename: file.name.slice(0, 200), mime_type: processed.mimeType,
    size_bytes: processed.buffer.length, width: processed.width, height: processed.height, alt_text: alt || null, folder,
  }).select("id").single();
  if (error) {
    await deleteObject(key).catch((e) => console.error("[newsroom-upload] orphan cleanup failed:", e));
    console.error("[newsroom-upload] database insert failed:", error.message);
    return json({ error: "The image could not be saved." }, 500);
  }

  const { error: auditErr } = await db.from("audit_logs").insert({
    actor_id: null, action: "media.upload", entity_type: "media", entity_id: data.id, summary: `Uploaded ${file.name} via the newsroom connection`, metadata: { via: "mcp" },
  });
  if (auditErr) console.error("[audit]", auditErr.message);

  return json({ id: data.id, url: publicUrl, width: processed.width, height: processed.height }, 201);
}
