import type { Attachment } from "@/lib/types";
import { AppError, errorFromResponse } from "@/lib/errors";

/** Prefix of an in-band error line in the /api/enhance text stream. */
export const ENHANCE_ERROR_MARK = "\u0000ERR:";

export type EnhanceRequest = {
  prompt: string;
  model: string;
  projectId?: string;
  attachments?: Attachment[];
  element?: { loc: string; snippet: string };
};

/**
 * Stream a sharpened prompt. `onText` receives the full text so far.
 * Resolves with the final text; throws on HTTP or provider errors.
 */
export async function streamEnhance(req: EnhanceRequest, onText: (text: string) => void, signal?: AbortSignal): Promise<string> {
  const res = await fetch("/api/enhance", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
    signal,
  });
  if (!res.ok || !res.body) throw await errorFromResponse(res, "Couldn't sharpen the prompt");
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
    const errAt = text.indexOf(ENHANCE_ERROR_MARK);
    if (errAt !== -1) {
      await reader.cancel().catch(() => {});
      throw new AppError("unknown", text.slice(errAt + ENHANCE_ERROR_MARK.length).trim() || "The model returned an error.");
    }
    onText(cleanEnhanced(text));
  }
  text += decoder.decode();
  const final = cleanEnhanced(text);
  if (!final) throw new AppError("unknown", "The model returned an empty prompt. Try again, or pick another model.");
  return final;
}

/** Strip wrappers some models add despite instructions (fences, quotes, "Here is…" preambles). */
export function cleanEnhanced(text: string): string {
  let t = text.replace(/^\s*```[a-z]*\s*\n?/i, "").replace(/\n?```\s*$/, "");
  t = t.replace(/^\s*(?:here(?:'s| is) (?:the |your |an? )?(?:rewritten |sharpened |improved |enhanced )?(?:brief|prompt|request|message)[^\n]*:\s*\n+)/i, "");
  t = t.replace(/^\s*<\/?rough_request>\s*/g, "");
  return t.replace(/\*\*(.+?)\*\*/g, "$1").trimStart();
}
