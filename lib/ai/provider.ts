import "server-only";

import { createAnthropic } from "@ai-sdk/anthropic";
import { createDeepSeek } from "@ai-sdk/deepseek";
import { createGoogle } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import { createMistral } from "@ai-sdk/mistral";
import { createOpenAI } from "@ai-sdk/openai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { createXai } from "@ai-sdk/xai";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import type { LanguageModel } from "ai";

import { decrypt } from "@/lib/crypto";
import { checkBaseUrl } from "./url-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { PROVIDER_MAP, parseModelRef, type ProviderId } from "./registry";

export class MissingKeyError extends Error {
  constructor(public provider: ProviderId) {
    super(`No API key configured for ${PROVIDER_MAP[provider].name}. Add one in Settings → API keys.`);
  }
}

/** `source` says whose key it is: the user's own, or a platform fallback from the env. */
type Credentials = { apiKey: string; baseUrl?: string | null; source: "own" | "platform" };

/** Which providers can this user use (own key or platform fallback)? */
export async function getAvailableProviders(userId: string): Promise<Record<ProviderId, "own" | "platform">> {
  const admin = createAdminClient();
  const { data } = await admin.from("api_keys").select("provider").eq("user_id", userId);
  const result = {} as Record<ProviderId, "own" | "platform">;
  for (const p of Object.values(PROVIDER_MAP)) {
    if (p.envVar && process.env[p.envVar]) result[p.id] = "platform";
  }
  for (const row of data ?? []) {
    if (row.provider in PROVIDER_MAP) result[row.provider as ProviderId] = "own";
  }
  return result;
}

export async function getCredentials(userId: string, provider: ProviderId): Promise<Credentials> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("api_keys")
    .select("encrypted_key, base_url")
    .eq("user_id", userId)
    .eq("provider", provider)
    .maybeSingle();

  if (data) return { apiKey: decrypt(data.encrypted_key), baseUrl: data.base_url, source: "own" };

  const envVar = PROVIDER_MAP[provider].envVar;
  const envKey = envVar ? process.env[envVar] : undefined;
  if (envKey) return { apiKey: envKey, source: "platform" };

  throw new MissingKeyError(provider);
}

export function buildModel(provider: ProviderId, modelId: string, creds: Credentials): LanguageModel {
  const { apiKey, baseUrl } = creds;
  switch (provider) {
    case "anthropic":
      return createAnthropic({ apiKey })(modelId);
    case "openai":
      return createOpenAI({ apiKey })(modelId);
    case "google":
      return createGoogle({ apiKey })(modelId);
    case "xai":
      return createXai({ apiKey })(modelId);
    case "groq":
      return createGroq({ apiKey })(modelId);
    case "deepseek":
      return createDeepSeek({ apiKey })(modelId);
    case "mistral":
      return createMistral({ apiKey })(modelId);
    case "openrouter":
      return createOpenRouter({ apiKey })(modelId);
    case "custom": {
      if (!baseUrl) throw new Error("The OpenAI-compatible provider needs a base URL.");
      const problem = checkBaseUrl(baseUrl);
      if (problem) throw new Error(problem);
      return createOpenAICompatible({ name: "custom", baseURL: baseUrl, apiKey: apiKey || undefined })(modelId);
    }
  }
}

export async function resolveModel(userId: string, ref: string) {
  const parsed = parseModelRef(ref);
  if (!parsed) throw new Error(`Invalid model "${ref}"`);
  const creds = await getCredentials(userId, parsed.provider);
  return { model: buildModel(parsed.provider, parsed.modelId, creds), keySource: creds.source, ...parsed };
}
