import { generateText } from "ai";
import { z } from "zod";

import { jsonError, readJson, requireUser, withErrors } from "@/lib/api";
import { buildModel, getCredentials } from "@/lib/ai/provider";
import { isProviderId, PROVIDER_MAP } from "@/lib/ai/registry";
import { friendlyAIError } from "@/lib/errors";
import { enforceRateLimit } from "@/lib/rate-limit";

export const maxDuration = 30;

const Body = z.object({ provider: z.string(), modelId: z.string().optional() });

/** Make a tiny real call with the stored key to confirm it works. */
async function handlePOST(req: Request) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const limited = await enforceRateLimit(auth.user.id, "key-test");
  if (limited) return limited;
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success || !isProviderId(parsed.data.provider)) return jsonError("That provider isn't supported.");
  const provider = parsed.data.provider;

  let modelRef: string = provider;
  try {
    const creds = await getCredentials(auth.user.id, provider);
    let modelId = parsed.data.modelId ?? PROVIDER_MAP[provider].models.at(-1)?.id;
    if (!modelId && provider === "custom") {
      const { data } = await auth.supabase.from("api_keys_public").select("model_ids").eq("provider", provider).maybeSingle();
      modelId = data?.model_ids?.[0];
    }
    if (!modelId) return jsonError("Add at least one model id before testing.");
    modelRef = `${provider}:${modelId}`;
    const { text } = await generateText({
      model: buildModel(provider, modelId, creds),
      prompt: "Reply with the single word: ok",
      maxOutputTokens: 16,
      maxRetries: 0,
    });
    return Response.json({ ok: true, modelId, reply: text.slice(0, 40) });
  } catch (err) {
    const friendly = friendlyAIError(err, modelRef);
    return Response.json({ ok: false, error: friendly.message, code: friendly.code });
  }
}

export const POST = withErrors(handlePOST);
