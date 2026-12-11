import { z } from "zod";

import { jsonError, readJson, requireUser, withErrors } from "@/lib/api";
import { isProviderId, PROVIDER_MAP } from "@/lib/ai/registry";
import { checkBaseUrl } from "@/lib/ai/url-guard";
import { encrypt, keyHint } from "@/lib/crypto";
import { createAdminClient } from "@/lib/supabase/admin";

const SaveBody = z.object({
  provider: z.string(),
  apiKey: z.string().max(500).default(""),
  label: z.string().max(80).optional(),
  baseUrl: z.url().max(500).optional().or(z.literal("")),
  modelIds: z.array(z.string().min(1).max(200)).max(30).optional(),
});

async function handleGET() {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { data, error } = await auth.supabase
    .from("api_keys_public")
    .select("id, provider, label, base_url, model_ids, key_hint, created_at")
    .order("created_at");
  if (error) return jsonError("Couldn't load your API keys. Refresh the page to try again.", 500);
  return Response.json({ keys: data });
}

async function handlePOST(req: Request) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;

  const parsed = SaveBody.safeParse(await readJson(req));
  if (!parsed.success) return jsonError("Check the form: the key, label or base URL is missing, invalid or too long.");
  const { provider, apiKey, label, baseUrl, modelIds } = parsed.data;
  if (!isProviderId(provider)) return jsonError("That provider isn't supported.");

  const info = PROVIDER_MAP[provider];
  if (info.needsBaseUrl && !baseUrl) return jsonError("A base URL is required for this provider");
  if (!info.needsBaseUrl && !apiKey.trim()) return jsonError("API key is required");
  if (info.needsBaseUrl && !modelIds?.length) return jsonError("Add at least one model id");
  if (baseUrl) {
    const problem = checkBaseUrl(baseUrl);
    if (problem) return jsonError(problem);
  }

  const admin = createAdminClient();
  const { error } = await admin.from("api_keys").upsert(
    {
      user_id: auth.user.id,
      provider,
      label: label || null,
      base_url: baseUrl || null,
      model_ids: modelIds?.length ? modelIds : null,
      encrypted_key: encrypt(apiKey.trim()),
      key_hint: apiKey.trim() ? keyHint(apiKey) : "none",
    },
    { onConflict: "user_id,provider" },
  );
  if (error) return jsonError("Couldn't save the key. Try again in a moment.", 500);
  return Response.json({ ok: true });
}

async function handleDELETE(req: Request) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const provider = new URL(req.url).searchParams.get("provider");
  if (!provider || !isProviderId(provider)) return jsonError("That provider isn't supported.");
  const admin = createAdminClient();
  const { error } = await admin.from("api_keys").delete().eq("user_id", auth.user.id).eq("provider", provider);
  if (error) return jsonError("Couldn't remove the key. Try again in a moment.", 500);
  return Response.json({ ok: true });
}

export const GET = withErrors(handleGET);
export const POST = withErrors(handlePOST);
export const DELETE = withErrors(handleDELETE);
