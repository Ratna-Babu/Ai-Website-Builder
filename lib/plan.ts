import { AppError, errorFromResponse } from "@/lib/errors";
import type { Attachment } from "@/lib/types";

/** Prefix of an in-band error line in the /api/plan text stream. */
export const STREAM_ERROR_MARK = "\u0000ERR:";

export type PlanRequest = {
  prompt: string;
  model: string;
  attachments?: Pick<Attachment, "path" | "mediaType" | "name">[];
  revise?: { plan: string; feedback: string };
};

/** Drop wrappers some models add anyway (fences, protocol tags) and stray whitespace. */
export function cleanPlan(text: string): string {
  return text
    .replace(/^\s*```(?:markdown|md)?\s*\n/i, "")
    .replace(/\n?```\s*$/, "")
    .replace(/<forge-suggestions>[\s\S]*?(<\/forge-suggestions>|$)/g, "")
    .replace(/<\/?forge-[^>]*>/g, "")
    .trimStart();
}

/** The project name from the plan's first "# heading", if any. */
export function planTitle(plan: string): string | null {
  const m = plan.match(/^#\s+(.+)$/m);
  const title = m?.[1]?.replace(/[*_`]/g, "").trim();
  return title ? title.slice(0, 80) : null;
}

/**
 * Stream a design plan. `onText` gets the full (cleaned) text so far.
 * Resolves with the final plan; throws an AppError on failure.
 */
export async function streamPlan(req: PlanRequest, onText: (text: string) => void, signal?: AbortSignal): Promise<string> {
  const res = await fetch("/api/plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
    signal,
  });
  if (!res.ok || !res.body) throw await errorFromResponse(res, "Couldn't prepare a plan");
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
    const errAt = text.indexOf(STREAM_ERROR_MARK);
    if (errAt !== -1) {
      await reader.cancel().catch(() => {});
      throw new AppError("unknown", text.slice(errAt + STREAM_ERROR_MARK.length).trim() || "The model returned an error.");
    }
    onText(cleanPlan(text));
  }
  text += decoder.decode();
  const final = cleanPlan(text).trim();
  if (!final) throw new AppError("unknown", "The model returned an empty plan. Try again, or pick another model.");
  return final;
}
