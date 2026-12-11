"use client";

import { toast } from "sonner";

import { toAppError, type AppError } from "@/lib/errors";

type Options = {
  /** Short headline; the error's own message becomes the description. */
  title?: string;
  /** Offer a Retry button for errors where retrying can help. */
  retry?: () => void;
  /** Settings tab for key problems (default: AI keys). */
  settingsTab?: "keys" | "deploy";
  /** Replace an existing toast with the same id instead of stacking. */
  id?: string | number;
};

function go(href: string) {
  window.location.assign(href);
}

/** The action a person can take to fix this kind of error, if any. */
function actionFor(e: AppError, opts: Options) {
  if (e.code === "unauthenticated") {
    return { label: "Sign in", onClick: () => go(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`) };
  }
  if (e.code === "missing_key" || e.code === "invalid_key" || e.code === "quota") {
    return { label: "Open settings", onClick: () => window.open(`/settings?tab=${opts.settingsTab ?? "keys"}`, "_blank", "noopener") };
  }
  if (opts.retry && e.retryable) return { label: "Retry", onClick: opts.retry };
  return undefined;
}

/** Show any error as a friendly toast with the most useful next step. Returns the normalised error. */
export function notifyError(err: unknown, opts: Options = {}): AppError {
  const e = toAppError(err);
  toast.error(opts.title ?? e.message, {
    id: opts.id ?? (e.code === "offline" || e.code === "unauthenticated" ? e.code : undefined),
    description: opts.title ? e.message : undefined,
    action: actionFor(e, opts),
    duration: e.code === "unauthenticated" || e.code === "missing_key" ? 12_000 : 7_000,
  });
  return e;
}
