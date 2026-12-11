import { streamText, type UserContent } from "ai";
import { z } from "zod";

import { jsonError, readJson, requireUser, withErrors } from "@/lib/api";
import { DESIGN_PLAN_PROMPT, DESIGN_PLAN_REVISION } from "@/lib/ai/prompts";
import { streamWithFallback } from "@/lib/ai/fallback";
import { MissingKeyError, resolveModel } from "@/lib/ai/provider";
import { getModelInfo, supportsVision } from "@/lib/ai/registry";
import { friendlyAIError } from "@/lib/errors";
import { STREAM_ERROR_MARK } from "@/lib/plan";
import type { Attachment } from "@/lib/types";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getErrorMessage } from "@/lib/utils";

export const maxDuration = 120;

const Body = z.object({
  prompt: z.string().trim().min(1).max(8000),
  model: z.string().min(3).max(200),
  attachments: z
    .array(z.object({ path: z.string(), mediaType: z.string(), name: z.string() }))
    .max(5)
    .default([]),
  /** Revising: the plan shown to the user and what they want changed. */
  revise: z.object({ plan: z.string().min(1).max(20_000), feedback: z.string().trim().min(1).max(3000) }).optional(),
});

/**
 * Stream a design plan for a new project (starting page "Plan first").
 * Nothing is stored: the plan only becomes part of a project once the person
 * accepts it. Errors arrive in-band after STREAM_ERROR_MARK.
 */
async function handlePOST(req: Request) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { supabase, user } = auth;

  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) return jsonError("Describe what you want to build first (up to 8,000 characters).", 400, "invalid_input");
  const body = parsed.data;

  let resolved;
  try {
    resolved = await resolveModel(user.id, body.model);
  } catch (err) {
    if (err instanceof MissingKeyError) return jsonError(err.message, 402, "missing_key");
    return jsonError(getErrorMessage(err), 400, "invalid_input");
  }

  const limited = await enforceRateLimit(user.id, "plan", resolved.keySource);
  if (limited) return limited;

  const content: UserContent = [{ type: "text", text: body.prompt }];
  if (body.attachments.length && supportsVision(body.model)) {
    for (const a of body.attachments as Attachment[]) {
      if (!a.path.startsWith(`${user.id}/`) || !a.mediaType.startsWith("image/")) continue;
      const { data: signed } = await supabase.storage.from("attachments").createSignedUrl(a.path, 600);
      if (signed?.signedUrl) content.push({ type: "file", data: new URL(signed.signedUrl), mediaType: a.mediaType });
    }
  }

  const messages = body.revise
    ? [
        { role: "user" as const, content },
        { role: "assistant" as const, content: body.revise.plan },
        { role: "user" as const, content: DESIGN_PLAN_REVISION(body.revise.plan, body.revise.feedback) },
      ]
    : [{ role: "user" as const, content }];

  const parts = streamWithFallback({
    userId: user.id,
    primary: { ref: body.model, model: resolved.model },
    vision: content.some((p) => p.type === "file"),
    signal: req.signal,
    start: (model, ref, signal) =>
      streamText({
        model,
        instructions: DESIGN_PLAN_PROMPT,
        messages,
        maxOutputTokens: Math.min(getModelInfo(ref)?.maxOutputTokens ?? 6000, 6000),
        abortSignal: signal,
        maxRetries: 1,
      }),
  });

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (s: string) => {
        try {
          controller.enqueue(encoder.encode(s));
        } catch {
          /* client went away */
        }
      };
      let any = false;
      try {
        for await (const part of parts) {
          if (part.type === "text-delta") {
            if (part.text) any = true;
            send(part.text);
          } else if (part.type === "error") {
            send(`\n${STREAM_ERROR_MARK}${friendlyAIError(part.error, body.model).message}`);
          }
        }
        if (!any && !req.signal.aborted) send(`\n${STREAM_ERROR_MARK}The model sent back an empty plan. Try again, or pick another model.`);
      } catch (err) {
        if (!req.signal.aborted) send(`\n${STREAM_ERROR_MARK}${friendlyAIError(err, body.model).message}`);
      }
      try {
        controller.close();
      } catch {
        /* already closed */
      }
    },
  });

  return new Response(stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}

export const POST = withErrors(handlePOST);
