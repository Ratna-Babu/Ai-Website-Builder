/**
 * Error vocabulary shared by the server (API routes) and the browser.
 *
 * Every failure the user can see is turned into an AppError with a stable
 * `code`, a human sentence, and whether retrying could help. The UI decides
 * what to offer from the code (sign in, add a key, retry…), never from
 * provider-specific message text.
 */

import { parseModelRef, PROVIDER_MAP } from "@/lib/ai/registry";

export type ErrorCode =
  | "offline"
  | "network"
  | "timeout"
  | "unauthenticated"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "too_large"
  | "invalid_input"
  | "missing_key"
  | "invalid_key"
  | "rate_limited"
  | "quota"
  | "overloaded"
  | "context_length"
  | "model_not_found"
  | "content_filtered"
  | "migration"
  | "server"
  | "unknown";

const RETRYABLE: ReadonlySet<ErrorCode> = new Set(["offline", "network", "timeout", "rate_limited", "overloaded", "server", "unknown"]);

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status?: number;
  constructor(code: ErrorCode, message: string, status?: number) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
  }
  get retryable() {
    return RETRYABLE.has(this.code);
  }
}

export function isAppError(err: unknown): err is AppError {
  return err instanceof AppError || (typeof err === "object" && err !== null && (err as { name?: string }).name === "AppError" && "code" in err);
}

/** HTTP status each code maps to when an API route returns it. */
export const STATUS_FOR: Record<ErrorCode, number> = {
  offline: 503,
  network: 502,
  timeout: 504,
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  too_large: 413,
  invalid_input: 400,
  missing_key: 402,
  invalid_key: 401,
  rate_limited: 429,
  quota: 402,
  overloaded: 503,
  context_length: 400,
  model_not_found: 400,
  content_filtered: 422,
  migration: 500,
  server: 500,
  unknown: 500,
};

function rawMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  if (err && typeof err === "object" && "message" in err) return String((err as { message: unknown }).message);
  try {
    return JSON.stringify(err);
  } catch {
    return "Unknown error";
  }
}

const clip = (s: string, n = 240) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

// ─── AI providers ───────────────────────────────────────────────────

type ProviderErrorShape = {
  name?: string;
  message?: string;
  statusCode?: number;
  status?: number;
  responseBody?: string;
  lastError?: unknown;
  errors?: unknown[];
  cause?: unknown;
  code?: string;
};

/** Dig the most specific provider error out of AI SDK wrappers (RetryError → lastError, cause chains). */
function innermost(err: unknown): ProviderErrorShape {
  let e = err as ProviderErrorShape;
  for (let i = 0; i < 5 && e && typeof e === "object"; i++) {
    if (e.lastError) e = e.lastError as ProviderErrorShape;
    else if (!e.statusCode && e.cause && typeof e.cause === "object") e = e.cause as ProviderErrorShape;
    else break;
  }
  return e ?? {};
}

export function providerName(modelRef?: string | null) {
  const parsed = modelRef ? parseModelRef(modelRef) : null;
  return parsed ? (PROVIDER_MAP[parsed.provider]?.name ?? parsed.provider) : "The AI provider";
}

/**
 * Turn anything a model call can throw (AI SDK APICallError / RetryError,
 * fetch failures, aborts) into an AppError with a message written for people.
 */
export function friendlyAIError(err: unknown, modelRef?: string | null): AppError {
  if (isAppError(err)) return err;
  const e = innermost(err);
  const name = providerName(modelRef);
  const status = e.statusCode ?? e.status;
  const text = `${e.message ?? ""} ${e.responseBody ?? ""} ${rawMessage(err)}`.toLowerCase();

  if (e.name === "AbortError" || /aborted|timed? ?out|timeout/.test(text)) {
    return new AppError("timeout", `${name} took too long to respond. Try again, or pick a faster model.`);
  }
  if (/fetch failed|econnrefused|enotfound|econnreset|eai_again|getaddrinfo|socket hang up|network/.test(text) && !status) {
    return new AppError("network", `Couldn't reach ${name}. Check your connection, or the base URL if you use a custom endpoint.`);
  }
  if (/insufficient_quota|exceeded your current quota|billing|credit balance|out of credits|payment required|insufficient balance/.test(text) || status === 402) {
    return new AppError("quota", `Your ${name} account is out of credits or over its quota. Top it up, or switch to another model.`);
  }
  if (status === 401 || status === 403 || /invalid.{0,12}api.?key|incorrect api key|api key not valid|authentication|unauthori[sz]ed|permission denied|invalid x-api-key/.test(text)) {
    return new AppError("invalid_key", `${name} rejected your API key. Update it in Settings → API keys.`);
  }
  if (status === 429 || /rate.?limit|too many requests/.test(text)) {
    return new AppError("rate_limited", `${name} is rate-limiting your requests. Wait a few seconds and retry, or switch model.`);
  }
  if (status === 529 || status === 503 || status === 502 || /overloaded|temporarily unavailable|service unavailable|capacity/.test(text)) {
    return new AppError("overloaded", `${name} is overloaded right now. Retry in a moment, or switch to another model.`);
  }
  if (/context.{0,20}(length|window)|too many tokens|prompt is too long|maximum context|token limit|input is too long|reduce the length/.test(text)) {
    return new AppError(
      "context_length",
      "This conversation and project are too large for this model's context window. Pick a model with a bigger window, or keep the request smaller.",
    );
  }
  if (status === 404 || /model.{0,30}(not found|does not exist|not supported|unknown)|no such model|invalid model/.test(text)) {
    return new AppError("model_not_found", `${name} doesn't recognise this model. Pick another one from the model menu.`);
  }
  if (/safety|content.?(filter|policy)|blocked|flagged/.test(text)) {
    return new AppError("content_filtered", `${name} declined this request because of its content policy. Try rephrasing it.`);
  }
  if (status && status >= 500) {
    return new AppError("server", `${name} had an internal error. Retry in a moment.`);
  }
  const detail = clip((e.message || rawMessage(err)).trim());
  return new AppError("unknown", `${name} returned an error: ${detail}`, status);
}

// ─── Supabase / Postgres ────────────────────────────────────────────

type DbErrorShape = { code?: string; message?: string; status?: number; statusCode?: string | number; name?: string };

/** Friendly version of a Supabase (PostgREST, Auth or Storage) error. */
export function friendlyDbError(err: unknown, action = "do that"): AppError {
  if (isAppError(err)) return err;
  const e = (err ?? {}) as DbErrorShape;
  const msg = (e.message ?? rawMessage(err)).toLowerCase();
  const status = typeof e.status === "number" ? e.status : Number(e.statusCode) || undefined;

  if (/failed to fetch|networkerror|network request failed|load failed/.test(msg)) return networkError();
  if (e.code === "PGRST301" || e.code === "PGRST303" || /jwt expired|invalid jwt|refresh token|not authenticated|auth session missing/.test(msg) || status === 401) {
    return new AppError("unauthenticated", "You’re signed out (or your session expired). Sign in to continue.", 401);
  }
  if (e.code === "42501" || /row-level security|permission denied/.test(msg) || status === 403) {
    return new AppError("forbidden", `You don't have permission to ${action}.`, 403);
  }
  if (e.code === "42703" || e.code === "42P01" || e.code === "PGRST202" || /column .* does not exist|could not find the function/.test(msg)) {
    return new AppError("migration", "The database is missing a migration. Run the newest files in supabase/migrations in the Supabase SQL editor.");
  }
  if (e.code === "PGRST116" || status === 404) return new AppError("not_found", "That item no longer exists.", 404);
  if (e.code === "23505") return new AppError("conflict", "That already exists.", 409);
  if (/payload too large|exceeded the maximum allowed size|entity too large/.test(msg) || status === 413) {
    return new AppError("too_large", "That file is too large.", 413);
  }
  if (e.code === "57014" || /timeout/.test(msg)) return new AppError("timeout", "The database took too long to respond. Try again.");
  return new AppError("server", `Couldn't ${action}. ${clip(e.message ?? "Please try again.", 160)}`, status);
}

/** Friendly version of a Supabase Auth error (sign in, sign up, reset). */
export function friendlyAuthError(err: unknown): AppError {
  if (isAppError(err)) return err;
  const e = (err ?? {}) as DbErrorShape;
  const msg = (e.message ?? rawMessage(err)).toLowerCase();
  const code = String(e.code ?? "");
  if (/failed to fetch|networkerror|network request failed|load failed/.test(msg)) return networkError();
  if (code === "invalid_credentials" || /invalid login credentials/.test(msg)) {
    return new AppError("invalid_input", "That email and password don't match. Check them, or reset your password.");
  }
  if (code === "email_not_confirmed" || /email not confirmed/.test(msg)) {
    return new AppError("invalid_input", "Confirm your email first. We sent you a link when you signed up.");
  }
  if (code === "user_already_exists" || code === "email_exists" || /already registered|already exists/.test(msg)) {
    return new AppError("conflict", "An account with this email already exists. Sign in instead.");
  }
  if (code === "weak_password" || /password should be|weak password/.test(msg)) {
    return new AppError("invalid_input", "Choose a stronger password: at least 8 characters, mixing letters and numbers.");
  }
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit" || /rate limit|too many/.test(msg) || e.status === 429) {
    return new AppError("rate_limited", "Too many attempts. Wait a minute, then try again.");
  }
  if (code === "same_password") return new AppError("invalid_input", "Pick a password different from your current one.");
  if (/session.*(missing|expired)|refresh token|jwt expired/.test(msg)) {
    return new AppError("unauthenticated", "This link has expired. Request a new one.");
  }
  if (/provider is not enabled|unsupported provider/.test(msg)) {
    return new AppError("invalid_input", "This sign-in method isn't enabled for this site yet. Use email instead.");
  }
  if (/signups not allowed|signup.*disabled/.test(msg)) return new AppError("forbidden", "New sign-ups are turned off on this site.");
  return new AppError("unknown", clip(e.message || "Couldn't sign you in. Please try again.", 200));
}

// ─── Network / HTTP (browser) ───────────────────────────────────────

export function networkError(): AppError {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return new AppError("offline", "You're offline. Check your connection and try again.");
  }
  return new AppError("network", "Couldn't reach the server. Check your connection and try again.");
}

/** Anything thrown by fetch / our helpers → AppError. */
export function toAppError(err: unknown): AppError {
  if (isAppError(err)) return err;
  if (err instanceof DOMException && err.name === "TimeoutError") return new AppError("timeout", "That took too long. Try again.");
  const msg = rawMessage(err);
  if (err instanceof TypeError && /fetch|network|load failed/i.test(msg)) return networkError();
  if (err && typeof err === "object" && "code" in err && typeof (err as DbErrorShape).code === "string") return friendlyDbError(err);
  return new AppError("unknown", clip(msg || "Something went wrong."));
}

/** Build an AppError from a failed Response from one of our API routes. */
export async function errorFromResponse(res: Response, fallback = "Something went wrong"): Promise<AppError> {
  const body = (await res.json().catch(() => null)) as { error?: string; code?: ErrorCode } | null;
  const code: ErrorCode =
    body?.code ??
    (res.status === 401
      ? "unauthenticated"
      : res.status === 402
        ? "missing_key"
        : res.status === 403
          ? "forbidden"
          : res.status === 404
            ? "not_found"
            : res.status === 413
              ? "too_large"
              : res.status === 429
                ? "rate_limited"
                : res.status === 504
                  ? "timeout"
                  : res.status >= 500
                    ? "server"
                    : "invalid_input");
  const message =
    body?.error ??
    (code === "unauthenticated"
      ? "You’re signed out (or your session expired). Sign in to continue."
      : code === "server"
        ? "The server had a problem. Try again in a moment."
        : code === "timeout"
          ? "The server took too long to respond. Try again."
          : `${fallback} (${res.status}).`);
  return new AppError(code, message, res.status);
}

/** The message to show for any error. */
export function errorMessage(err: unknown): string {
  return toAppError(err).message;
}
