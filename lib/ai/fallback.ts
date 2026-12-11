import "server-only";

import type { LanguageModel } from "ai";

import { resolveModel } from "@/lib/ai/provider";
import { backupModels, modelLabel } from "@/lib/ai/registry";
import { AppError, friendlyAIError } from "@/lib/errors";

/** Failures where another model on the same key has a real chance of working. */
const FALLBACK_CODES = new Set(["overloaded", "rate_limited", "quota", "server", "model_not_found", "timeout"]);

export function canFallBack(err: AppError) {
  return FALLBACK_CODES.has(err.code);
}

/**
 * How long a model may stay completely silent before we give up on it and try
 * a backup. Providers under heavy load sometimes accept a request and then
 * never answer; without this the request would hang until the platform's
 * function timeout. Generous, so slow "thinking" models aren't cut off.
 */
const FIRST_RESPONSE_MS = 90_000;

/** Parts that mean the model has really started answering. */
const LIVE_PARTS = new Set(["text-delta", "reasoning-delta", "tool-call", "finish-step", "finish"]);

type Part = { type: string; error?: unknown; text?: string };

/** Emitted between attempts, so a route can tell the person which model answered. */
export type FallbackPart = { type: "fallback"; from: string; to: string; reason: AppError };

/**
 * Stream from `primary`, and if it fails *before writing any text* with an
 * error another model could avoid (overloaded, quota, rate limit, no answer…),
 * retry the same request on the provider's backup models with the same key.
 *
 * Yields the parts of whichever attempt is used, plus a `fallback` part per
 * switch. If every attempt fails, the original model's error is yielded.
 * `start` must pass the given `signal` to the model call as its abortSignal.
 */
export async function* streamWithFallback<P extends Part>(opts: {
  userId: string;
  primary: { ref: string; model: LanguageModel };
  vision?: boolean;
  start: (model: LanguageModel, ref: string, signal: AbortSignal) => { stream: AsyncIterable<P> };
  /** The request's own signal: the person pressed Stop or left. */
  signal: AbortSignal;
  firstResponseMs?: number;
}): AsyncGenerator<P | FallbackPart> {
  const refs = [opts.primary.ref, ...backupModels(opts.primary.ref, { vision: opts.vision })];
  const attempted: string[] = [];
  let firstError: AppError | null = null;

  for (let i = 0; i < refs.length; i++) {
    const ref = refs[i];
    let model: LanguageModel;
    try {
      model = i === 0 ? opts.primary.model : (await resolveModel(opts.userId, ref)).model;
    } catch {
      continue;
    }
    attempted.push(ref);

    // Per-attempt cancel: the person's Stop, or our own "no answer" timer.
    const silence = new AbortController();
    let silent = false;
    const timer = setTimeout(() => {
      silent = true;
      silence.abort();
    }, opts.firstResponseMs ?? FIRST_RESPONSE_MS);
    const signal = AbortSignal.any([opts.signal, silence.signal]);

    let wrote = false;
    let held: AppError | null = null;
    try {
      for await (const part of opts.start(model, ref, signal).stream) {
        if (LIVE_PARTS.has(part.type)) clearTimeout(timer);
        if (silent) continue; // swallow the abort parts of an attempt we cancelled
        if (part.type === "error" && !wrote) {
          // Hold the error until we know whether to switch models.
          held = friendlyAIError(part.error, ref);
          continue;
        }
        if (held) continue; // trailing parts of a failed attempt
        if (part.type === "text-delta" && part.text) wrote = true;
        yield part;
      }
    } catch (err) {
      if (opts.signal.aborted || wrote) throw err;
      if (!silent) held = friendlyAIError(err, ref);
    } finally {
      clearTimeout(timer);
    }

    if (opts.signal.aborted) return;
    if (silent && !wrote) held = new AppError("timeout", `${modelLabel(ref)} didn't respond. The provider may be overloaded.`);
    if (!held) return;

    firstError ??= held;
    const next = refs[i + 1];
    if (!next || !canFallBack(held)) break;
    console.warn(`[ai] ${ref} failed (${held.code}); trying ${next}`);
    yield { type: "fallback", from: ref, to: next, reason: held };
  }

  if (!firstError) return;
  // Report the original model's failure, mentioning any backups that also failed.
  const backups = attempted.slice(1);
  const tried = backups.length ? ` (Also tried ${backups.map(modelLabel).join(" and ")}.)` : "";
  yield { type: "error", error: new AppError(firstError.code, firstError.message + tried, firstError.status) } as P;
}
