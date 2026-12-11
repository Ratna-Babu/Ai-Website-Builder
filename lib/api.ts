import "server-only";

import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";

import { AppError, STATUS_FOR, type ErrorCode } from "@/lib/errors";
import { getUser } from "@/lib/supabase/server";

export { migrationHint } from "@/lib/db-errors";

/** Every API error has the same shape: `{ error: string, code: ErrorCode }`. */
export function jsonError(message: string, status = 400, code?: ErrorCode) {
  const resolved: ErrorCode =
    code ?? (status === 401 ? "unauthenticated" : status === 402 ? "missing_key" : status === 403 ? "forbidden" : status === 404 ? "not_found" : status >= 500 ? "server" : "invalid_input");
  return NextResponse.json({ error: message, code: resolved }, { status });
}

export function errorResponse(err: AppError) {
  return jsonError(err.message, err.status ?? STATUS_FOR[err.code], err.code);
}

/** Resolve the authenticated user for an API route, or return a 401 response. */
type Authed = { supabase: Awaited<ReturnType<typeof getUser>>["supabase"]; user: NonNullable<Awaited<ReturnType<typeof getUser>>["user"]> };

export async function requireUser(): Promise<Authed | { error: Response }> {
  const { supabase, user } = await getUser();
  if (!user) return { error: jsonError("You’re signed out (or your session expired). Sign in to continue.", 401, "unauthenticated") };
  return { supabase, user };
}

/** Parse a JSON request body; `null` when it isn't valid JSON. */
export async function readJson(req: Request): Promise<unknown> {
  return req.json().catch(() => null);
}

/**
 * Wrap a route handler so an unexpected exception becomes a clean JSON 500
 * (logged on the server) instead of an HTML error page the client can't read.
 */
export function withErrors<A extends unknown[]>(handler: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (err) {
      // Next.js signals (prerender bail-out, redirect, notFound) must keep propagating.
      unstable_rethrow(err);
      if (err instanceof AppError) return errorResponse(err);
      console.error("[api] unhandled error", err);
      const message = err instanceof Error ? err.message : "";
      // Missing server configuration: say exactly what to fix (names only, never values).
      if (/(ENCRYPTION_KEY|SUPABASE_SERVICE_ROLE_KEY|SUPABASE_URL|SUPABASE_ANON_KEY)/.test(message)) {
        return jsonError(`The server isn't fully configured: ${message}. Set it in .env.local and restart.`, 500, "server");
      }
      if (/Malformed ciphertext|bad decrypt|unable to authenticate data/i.test(message)) {
        return jsonError("A stored key can't be decrypted (the server's ENCRYPTION_KEY changed). Re-enter it in Settings → API keys.", 500, "invalid_key");
      }
      return jsonError("Something went wrong on our side. Please try again.", 500, "server");
    }
  };
}
