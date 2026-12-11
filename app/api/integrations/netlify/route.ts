import { z } from "zod";

import { jsonError, readJson, requireUser, withErrors } from "@/lib/api";
import { encrypt, keyHint } from "@/lib/crypto";
import { getNetlifyUser, NETLIFY_PROVIDER, NetlifyError } from "@/lib/deploy/netlify";
import { createAdminClient } from "@/lib/supabase/admin";

/** Is Netlify connected for this user? (never returns the token) */
async function handleGET() {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { data } = await auth.supabase
    .from("api_keys_public")
    .select("key_hint, label, created_at")
    .eq("provider", NETLIFY_PROVIDER)
    .maybeSingle();
  return Response.json(data ? { connected: true, hint: data.key_hint, account: data.label } : { connected: false });
}

const Body = z.object({ token: z.string().trim().min(10).max(300) });

/** Verify a personal access token against Netlify, then store it encrypted. */
async function handlePOST(req: Request) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) return jsonError("Paste a Netlify personal access token. It's usually 40+ characters.");

  let account: string | null = null;
  try {
    const user = await getNetlifyUser(parsed.data.token);
    account = user.slug ?? user.full_name ?? null;
  } catch (err) {
    const status = err instanceof NetlifyError && err.status === 401 ? 400 : 502;
    return err instanceof NetlifyError && err.status === 401
      ? jsonError("Netlify rejected that token. Create a new personal access token and paste it again.", status, "invalid_key")
      : jsonError("Couldn't reach Netlify. Check your connection and try again.", status, "network");
  }

  const { error } = await createAdminClient()
    .from("api_keys")
    .upsert(
      {
        user_id: auth.user.id,
        provider: NETLIFY_PROVIDER,
        label: account,
        encrypted_key: encrypt(parsed.data.token),
        key_hint: keyHint(parsed.data.token),
      },
      { onConflict: "user_id,provider" },
    );
  if (error) return jsonError("Couldn't save the token. Try again in a moment.", 500);
  return Response.json({ connected: true, hint: keyHint(parsed.data.token), account });
}

async function handleDELETE() {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { error } = await createAdminClient().from("api_keys").delete().eq("user_id", auth.user.id).eq("provider", NETLIFY_PROVIDER);
  if (error) return jsonError("Couldn't disconnect Netlify. Try again in a moment.", 500);
  return Response.json({ connected: false });
}

export const GET = withErrors(handleGET);
export const POST = withErrors(handlePOST);
export const DELETE = withErrors(handleDELETE);
