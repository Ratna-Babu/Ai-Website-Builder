import "server-only";

import { jsonError } from "@/lib/api";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Per-user request limits, counted in Postgres (migration 0006).
 *
 * Every AI route has an hourly limit that protects the server. Requests that
 * run on a platform fallback key (an env key, not the user's own) also count
 * against a small daily allowance, because those cost *you* money.
 */
export type LimitKind = "chat" | "plan" | "enhance" | "key-test" | "deploy";

const HOUR = 3600;
const DAY = 86_400;

const HOURLY: Record<LimitKind, { limit: number; noun: string }> = {
  chat: { limit: 120, noun: "messages" },
  plan: { limit: 60, noun: "plans" },
  enhance: { limit: 120, noun: "prompt rewrites" },
  "key-test": { limit: 30, noun: "key tests" },
  deploy: { limit: 30, noun: "publishes" },
};

function platformDailyLimit() {
  const n = Number(process.env.PLATFORM_DAILY_LIMIT);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 25;
}

type Verdict = { allowed: boolean; remaining: number; reset_at: string };

async function consume(userId: string, bucket: string, limit: number, windowSeconds: number): Promise<Verdict | null> {
  const { data, error } = await createAdminClient()
    .rpc("consume_rate_limit", { p_user: userId, p_bucket: bucket, p_limit: limit, p_window_seconds: windowSeconds })
    .single<Verdict>();
  if (error) {
    console.warn(`[rate-limit] ${bucket}: ${error.message} (is migration 0006_rate_limits.sql applied?)`);
    return null;
  }
  return data;
}

function wait(resetAt: string) {
  const mins = Math.max(1, Math.ceil((new Date(resetAt).getTime() - Date.now()) / 60_000));
  return mins >= 90 ? `${Math.round(mins / 60)} hours` : `${mins} minute${mins === 1 ? "" : "s"}`;
}

function tooMany(message: string, resetAt: string) {
  const res = jsonError(message, 429, "rate_limited");
  const secs = Math.max(1, Math.ceil((new Date(resetAt).getTime() - Date.now()) / 1000));
  res.headers.set("Retry-After", String(secs));
  return res;
}

/**
 * Count a request. Returns a 429 response to send back when the user is over
 * a limit, or null to carry on.
 *
 * If the limiter itself is unavailable (migration not applied), requests on
 * the user's own key are let through; platform-key requests are refused, so a
 * misconfigured deploy can never spend your credits without limit.
 */
export async function enforceRateLimit(userId: string, kind: LimitKind, keySource: "own" | "platform" = "own"): Promise<Response | null> {
  const { limit, noun } = HOURLY[kind];
  const hourly = await consume(userId, kind, limit, HOUR);
  if (hourly && !hourly.allowed) {
    return tooMany(`You've reached the limit of ${limit} ${noun} per hour. Try again in ${wait(hourly.reset_at)}.`, hourly.reset_at);
  }

  if (keySource === "platform" && kind !== "key-test" && kind !== "deploy") {
    const daily = platformDailyLimit();
    const verdict = await consume(userId, "platform", daily, DAY);
    if (!verdict) {
      return jsonError("Free usage is unavailable right now. Add your own API key in Settings → API keys to keep building.", 503, "missing_key");
    }
    if (!verdict.allowed) {
      return tooMany(
        `You've used today's ${daily} free requests. Add your own API key in Settings → API keys to keep going, or come back in ${wait(verdict.reset_at)}.`,
        verdict.reset_at,
      );
    }
  }
  return null;
}
