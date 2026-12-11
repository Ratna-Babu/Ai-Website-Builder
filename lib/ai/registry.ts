/**
 * Provider & model catalog. Safe to import on client and server.
 * A model reference is the string "<providerId>:<modelId>".
 * Users can also type any custom model id for a provider; the catalog is just
 * the curated default list.
 */

export type ProviderId =
  | "anthropic"
  | "openai"
  | "google"
  | "xai"
  | "groq"
  | "deepseek"
  | "mistral"
  | "openrouter"
  | "custom";

export type ModelInfo = {
  id: string;
  label: string;
  vision?: boolean;
  /** Shown with a star in the picker. */
  recommended?: boolean;
  /** Max output tokens we request (keeps long generations from truncating). */
  maxOutputTokens?: number;
};

export type ProviderInfo = {
  id: ProviderId;
  name: string;
  keyUrl?: string;
  envVar?: string;
  keyPlaceholder: string;
  /** Requires a base URL (OpenAI-compatible endpoints). */
  needsBaseUrl?: boolean;
  models: ModelInfo[];
};

export const PROVIDERS: ProviderInfo[] = [
  {
    id: "anthropic",
    name: "Anthropic",
    keyUrl: "https://console.anthropic.com/settings/keys",
    envVar: "ANTHROPIC_API_KEY",
    keyPlaceholder: "sk-ant-...",
    models: [
      { id: "claude-opus-5-5", label: "Claude Opus 5.5", vision: true, recommended: true, maxOutputTokens: 32000 },
      { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5", vision: true, recommended: true, maxOutputTokens: 32000 },
      { id: "claude-fable-5-2", label: "Claude Fable 5.2", vision: true, maxOutputTokens: 32000 },
      { id: "claude-haiku-5-5", label: "Claude Haiku 5.5", vision: true, maxOutputTokens: 32000 },
      { id: "claude-sonnet-4-6", label: "Claude Sonnet 4.6", vision: true, maxOutputTokens: 32000 },
    ],
  },
  {
    id: "openai",
    name: "OpenAI",
    keyUrl: "https://platform.openai.com/api-keys",
    envVar: "OPENAI_API_KEY",
    keyPlaceholder: "sk-...",
    models: [
      { id: "gpt-6.2-sol", label: "GPT-6.2 Sol", vision: true, recommended: true, maxOutputTokens: 32000 },
      { id: "gpt-6.2-astra", label: "GPT-6.2 Astra", vision: true, maxOutputTokens: 32000 },
      { id: "gpt-5.5", label: "GPT-5.5", vision: true, maxOutputTokens: 32000 },
      { id: "gpt-5.4-mini", label: "GPT-5.4 mini", vision: true, maxOutputTokens: 32000 },
      { id: "gpt-4.1", label: "GPT-4.1", vision: true, maxOutputTokens: 32000 },
    ],
  },
  {
    id: "google",
    name: "Google Gemini",
    keyUrl: "https://aistudio.google.com/apikey",
    envVar: "GOOGLE_GENERATIVE_AI_API_KEY",
    keyPlaceholder: "AIza...",
    models: [
      { id: "gemini-pro-latest", label: "Gemini Pro (latest)", vision: true, recommended: true, maxOutputTokens: 32000 },
      { id: "gemini-flash-latest", label: "Gemini Flash (latest)", vision: true, maxOutputTokens: 32000 },
      { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash", vision: true, maxOutputTokens: 32000 },
      { id: "gemini-flash-lite-latest", label: "Gemini Flash-Lite (latest)", vision: true, maxOutputTokens: 32000 },
    ],
  },
  {
    id: "xai",
    name: "xAI Grok",
    keyUrl: "https://console.x.ai",
    envVar: "XAI_API_KEY",
    keyPlaceholder: "xai-...",
    models: [
      { id: "grok-4.7", label: "Grok 4.7", vision: true, recommended: true, maxOutputTokens: 32000 },
      { id: "grok-code-fast-1", label: "Grok Code Fast", maxOutputTokens: 32000 },
      { id: "grok-latest", label: "Grok (latest)", vision: true, maxOutputTokens: 32000 },
    ],
  },
  {
    id: "groq",
    name: "Groq",
    keyUrl: "https://console.groq.com/keys",
    envVar: "GROQ_API_KEY",
    keyPlaceholder: "gsk_...",
    models: [
      { id: "openai/gpt-oss-120b", label: "GPT-OSS 120B", recommended: true, maxOutputTokens: 32000 },
      { id: "moonshotai/kimi-k2-instruct-0905", label: "Kimi K2", maxOutputTokens: 16000 },
      { id: "qwen/qwen3.6-27b", label: "Qwen 3.6 27B", maxOutputTokens: 16000 },
      { id: "meta-llama/llama-4-maverick-17b-128e-instruct", label: "Llama 4 Maverick", vision: true, maxOutputTokens: 8000 },
    ],
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    keyUrl: "https://platform.deepseek.com/api_keys",
    envVar: "DEEPSEEK_API_KEY",
    keyPlaceholder: "sk-...",
    models: [
      { id: "deepseek-v4-pro", label: "DeepSeek V4 Pro", recommended: true, maxOutputTokens: 32000 },
      { id: "deepseek-v4-flash", label: "DeepSeek V4 Flash", maxOutputTokens: 32000 },
    ],
  },
  {
    id: "mistral",
    name: "Mistral",
    keyUrl: "https://console.mistral.ai/api-keys",
    envVar: "MISTRAL_API_KEY",
    keyPlaceholder: "...",
    models: [
      { id: "mistral-large-latest", label: "Mistral Large", vision: true, recommended: true, maxOutputTokens: 32000 },
      { id: "codestral-latest", label: "Codestral", maxOutputTokens: 32000 },
      { id: "mistral-medium-latest", label: "Mistral Medium", vision: true, maxOutputTokens: 32000 },
    ],
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    keyUrl: "https://openrouter.ai/keys",
    envVar: "OPENROUTER_API_KEY",
    keyPlaceholder: "sk-or-...",
    models: [
      { id: "anthropic/claude-sonnet-5.5", label: "Claude Sonnet 5.5 (via OpenRouter)", vision: true, recommended: true, maxOutputTokens: 32000 },
      { id: "openai/gpt-6.2-sol", label: "GPT-6.2 Sol (via OpenRouter)", vision: true, maxOutputTokens: 32000 },
      { id: "google/gemini-pro-latest", label: "Gemini Pro (via OpenRouter)", vision: true, maxOutputTokens: 32000 },
      { id: "qwen/qwen3-coder", label: "Qwen3 Coder (via OpenRouter)", maxOutputTokens: 32000 },
    ],
  },
  {
    id: "custom",
    name: "OpenAI-compatible",
    keyPlaceholder: "optional for local servers",
    needsBaseUrl: true,
    models: [],
  },
];

export const PROVIDER_MAP = Object.fromEntries(PROVIDERS.map((p) => [p.id, p])) as Record<
  ProviderId,
  ProviderInfo
>;

export function isProviderId(v: string): v is ProviderId {
  return v in PROVIDER_MAP;
}

export function parseModelRef(ref: string): { provider: ProviderId; modelId: string } | null {
  const idx = ref.indexOf(":");
  if (idx <= 0) return null;
  const provider = ref.slice(0, idx);
  const modelId = ref.slice(idx + 1);
  if (!isProviderId(provider) || !modelId) return null;
  return { provider, modelId };
}

export function modelRef(provider: ProviderId, modelId: string) {
  return `${provider}:${modelId}`;
}

export function getModelInfo(ref: string): (ModelInfo & { provider: ProviderInfo }) | null {
  const parsed = parseModelRef(ref);
  if (!parsed) return null;
  const provider = PROVIDER_MAP[parsed.provider];
  const model = provider.models.find((m) => m.id === parsed.modelId);
  return {
    ...(model ?? { id: parsed.modelId, label: parsed.modelId }),
    provider,
  };
}

/** Custom model ids are assumed to support vision unless we know otherwise. */
export function supportsVision(ref: string): boolean {
  const info = getModelInfo(ref);
  if (!info) return false;
  const known = info.provider.models.find((m) => m.id === info.id);
  return known ? Boolean(known.vision) : true;
}

export const DEFAULT_MODEL = "anthropic:claude-sonnet-5-5";

/**
 * Same-provider stand-ins, tried in order when the chosen model is overloaded
 * or out of quota before it has written anything. They use the same key, and
 * are picked for availability (free-tier quotas are per model on Google).
 */
const BACKUPS: Partial<Record<ProviderId, string[]>> = {
  anthropic: ["claude-sonnet-5-5", "claude-haiku-5-5"],
  openai: ["gpt-5.5", "gpt-5.4-mini"],
  google: ["gemini-flash-lite-latest", "gemini-flash-latest", "gemini-3.8-flash"],
  xai: ["grok-latest", "grok-code-fast-1"],
  groq: ["openai/gpt-oss-120b", "moonshotai/kimi-k2-instruct-0905"],
  deepseek: ["deepseek-v4-flash", "deepseek-v4-pro"],
  mistral: ["mistral-medium-latest", "mistral-large-latest"],
};

/** Up to `max` backup model refs for `ref` (never `ref` itself; vision-capable ones only when needed). */
export function backupModels(ref: string, opts: { vision?: boolean; max?: number } = {}): string[] {
  const parsed = parseModelRef(ref);
  if (!parsed) return [];
  return (BACKUPS[parsed.provider] ?? [])
    .filter((id) => id !== parsed.modelId)
    .map((id) => modelRef(parsed.provider, id))
    .filter((r) => !opts.vision || supportsVision(r))
    .slice(0, opts.max ?? 2);
}

export function modelLabel(ref: string): string {
  return getModelInfo(ref)?.label ?? ref;
}
