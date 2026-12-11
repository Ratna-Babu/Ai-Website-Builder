import { streamText, type UserContent } from "ai";
import { z } from "zod";

import { jsonError, readJson, requireUser, withErrors } from "@/lib/api";
import { buildProjectContext } from "@/lib/ai/context";
import { ENHANCE_CONTEXT, ENHANCE_FOLLOWUP_PROMPT, ENHANCE_NEW_PROMPT } from "@/lib/ai/prompts";
import { streamWithFallback } from "@/lib/ai/fallback";
import { MissingKeyError, resolveModel } from "@/lib/ai/provider";
import { supportsVision } from "@/lib/ai/registry";
import { ENHANCE_ERROR_MARK } from "@/lib/enhance";
import { friendlyAIError } from "@/lib/errors";
import type { Attachment, FileMap } from "@/lib/types";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getErrorMessage } from "@/lib/utils";

export const maxDuration = 60;

const Body = z.object({
  prompt: z.string().min(1).max(5000),
  model: z.string().min(3).max(200),
  /** Present when sharpening a follow-up inside a project. */
  projectId: z.uuid().optional(),
  attachments: z
    .array(z.object({ path: z.string(), mediaType: z.string(), name: z.string() }))
    .max(5)
    .default([]),
  element: z.object({ loc: z.string().max(300), snippet: z.string().max(8000) }).optional(),
});

/** Smaller than a build: the sharpener needs the shape of the code, not all of it. */
const CONTEXT_BUDGET = 48_000;

async function handlePOST(req: Request) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { supabase, user } = auth;

  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) return jsonError("Write a prompt first (up to 5,000 characters).");
  const body = parsed.data;

  let resolved;
  try {
    resolved = await resolveModel(user.id, body.model);
  } catch (err) {
    if (err instanceof MissingKeyError) return jsonError(err.message, 402, "missing_key");
    return jsonError(getErrorMessage(err), 400);
  }

  const limited = await enforceRateLimit(user.id, "enhance", resolved.keySource);
  if (limited) return limited;

  // Follow-up mode: ground the rewrite in the real project.
  let context = "";
  if (body.projectId) {
    const { data: project } = await supabase
      .from("projects")
      .select("id, title, files, instructions")
      .eq("id", body.projectId)
      .eq("owner_id", user.id)
      .maybeSingle();
    const files = (project?.files as FileMap | undefined) ?? {};
    if (project && Object.keys(files).length > 0) {
      const { data: recentRows } = await supabase
        .from("messages")
        .select("content")
        .eq("project_id", project.id)
        .eq("role", "user")
        .order("created_at", { ascending: false })
        .limit(6);
      context = ENHANCE_CONTEXT({
        title: project.title ?? "",
        knowledge: (project.instructions as string | null)?.trim() ?? "",
        recent: (recentRows ?? []).reverse().map((r: { content: string }) => r.content.replace(/\s+/g, " ").slice(0, 300)),
        files: buildProjectContext(files, body.prompt, CONTEXT_BUDGET),
        element: body.element ? `${body.element.loc}\n${body.element.snippet}` : undefined,
      });
    }
  }
  const followUp = context.length > 0;

  const content: UserContent = [{ type: "text", text: `<rough_request>\n${body.prompt}\n</rough_request>` }];
  if (body.attachments.length && supportsVision(body.model)) {
    for (const a of body.attachments as Attachment[]) {
      if (!a.path.startsWith(`${user.id}/`) || !a.mediaType.startsWith("image/")) continue;
      const { data: signed } = await supabase.storage.from("attachments").createSignedUrl(a.path, 300);
      if (signed?.signedUrl) content.push({ type: "file", data: new URL(signed.signedUrl), mediaType: a.mediaType });
    }
  }

  const parts = streamWithFallback({
    userId: user.id,
    primary: { ref: body.model, model: resolved.model },
    vision: content.some((p) => p.type === "file"),
    signal: req.signal,
    start: (model, _ref, signal) =>
      streamText({
        model,
        instructions: followUp ? `${ENHANCE_FOLLOWUP_PROMPT}\n\n${context}` : ENHANCE_NEW_PROMPT,
        messages: [{ role: "user", content }],
        maxOutputTokens: followUp ? 900 : 1600,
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
      try {
        for await (const part of parts) {
          if (part.type === "text-delta") send(part.text);
          else if (part.type === "error") send(`\n${ENHANCE_ERROR_MARK}${friendlyAIError(part.error, body.model).message}`);
        }
      } catch (err) {
        if (!req.signal.aborted) send(`\n${ENHANCE_ERROR_MARK}${friendlyAIError(err, body.model).message}`);
      }
      try {
        controller.close();
      } catch {
        /* already closed */
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Enhance-Mode": followUp ? "follow-up" : "new" },
  });
}

export const POST = withErrors(handlePOST);
