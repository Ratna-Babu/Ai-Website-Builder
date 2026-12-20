import { streamText, type LanguageModel, type ModelMessage, type UserContent } from "ai";
import { z } from "zod";

import { jsonError, migrationHint, readJson, requireUser, withErrors } from "@/lib/api";
import { buildProjectContext } from "@/lib/ai/context";
import {
  BUILD_SYSTEM_PROMPT,
  CONTINUE_PROMPT,
  FIX_ERROR_PROMPT,
  DESIGN_PLAN_CHAT_SUFFIX,
  DESIGN_PLAN_PROMPT,
  PLAN_SYSTEM_PROMPT,
  PROJECT_KNOWLEDGE,
  RESUME_PROMPT,
  SELECTED_ELEMENT_NOTE,
  TITLE_FALLBACK,
} from "@/lib/ai/prompts";
import { streamWithFallback } from "@/lib/ai/fallback";
import { MissingKeyError, resolveModel } from "@/lib/ai/provider";
import { getModelInfo, modelLabel, supportsVision } from "@/lib/ai/registry";
import { buildThinkingOptions } from "@/lib/ai/thinking";
import { applyResponse, compactForHistory, fileProgress, RESUME_MARK } from "@/lib/artifact/parser";
import { isStarterApp, withManagedFiles } from "@/lib/template/files";
import type { Attachment, FileMap, MessageKind, MessageRow, Usage } from "@/lib/types";
import { AppError, friendlyAIError } from "@/lib/errors";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getErrorMessage } from "@/lib/utils";

export const maxDuration = 300;

const Body = z.object({
  projectId: z.uuid(),
  prompt: z.string().min(1).max(20_000),
  model: z.string().min(3).max(200),
  kind: z.enum(["build", "fix", "plan", "continue"]).default("build"),
  attachments: z
    .array(z.object({ path: z.string(), mediaType: z.string(), name: z.string() }))
    .max(5)
    .default([]),
  selectedElement: z.object({ loc: z.string().max(300), snippet: z.string().max(8000) }).optional(),
});

const HISTORY_LIMIT = 16;
/** How many times a cut-off reply is picked back up automatically. */
const MAX_RESUMES = 2;
/** Mid-reply failures worth resuming from (the provider dropped the stream). */
const RESUMABLE = new Set(["overloaded", "rate_limited", "server", "timeout", "network"]);

export const POST = withErrors(async (req: Request): Promise<Response> => {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { supabase, user } = auth;

  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) return jsonError("That request was malformed. Reload the page and try again.", 400, "invalid_input");
  const body = parsed.data;

  // RLS guarantees the user can only load their own project.
  const { data: project, error: projectErr } = await supabase
    .from("projects")
    .select("id, title, files, instructions")
    .eq("id", body.projectId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (projectErr) {
    const hint = migrationHint(projectErr);
    return jsonError(hint ?? "Couldn't load this project. Try again in a moment.", 500, hint ? "migration" : "server");
  }
  if (!project) return jsonError("This project doesn't exist anymore, or it isn't yours.", 404, "not_found");

  let resolved;
  try {
    resolved = await resolveModel(user.id, body.model);
  } catch (err) {
    if (err instanceof MissingKeyError) return jsonError(err.message, 402, "missing_key");
    return jsonError(getErrorMessage(err), 400, "invalid_input");
  }

  const limited = await enforceRateLimit(user.id, "chat", resolved.keySource);
  if (limited) return limited;

  const plan = body.kind === "plan";
  const storedKind: MessageKind = body.kind === "continue" ? "build" : body.kind;
  // What the user sees in the thread vs. what the model is told.
  const visibleText =
    body.kind === "fix" ? FIX_ERROR_PROMPT(body.prompt) : body.kind === "continue" ? "Continue where you left off." : body.prompt;
  const modelText = body.kind === "continue" ? CONTINUE_PROMPT : visibleText;

  // Persist the user turn first so it is never lost.
  const { data: userMsg, error: insertErr } = await supabase
    .from("messages")
    .insert({
      project_id: project.id,
      role: "user",
      content: visibleText,
      attachments: body.attachments,
      model: body.model,
      kind: storedKind,
    })
    .select("id")
    .single();
  if (insertErr) {
    const hint = migrationHint(insertErr);
    return jsonError(hint ?? "Couldn't save your message. Check your connection and try again.", 500, hint ? "migration" : "server");
  }

  const { data: historyRows } = await supabase
    .from("messages")
    .select("id, role, content, status")
    .eq("project_id", project.id)
    .neq("id", userMsg.id)
    .order("created_at", { ascending: false })
    .limit(HISTORY_LIMIT);

  const history: ModelMessage[] = (historyRows ?? [])
    .reverse()
    .filter((m: Pick<MessageRow, "content" | "status">) => m.content.trim().length > 0)
    .map((m: Pick<MessageRow, "role" | "content">) =>
      m.role === "assistant"
        ? { role: "assistant", content: compactForHistory(m.content) }
        : { role: "user", content: m.content },
    );

  // Current user turn: text (+ selected element) + images.
  const content: UserContent = [];
  let text = modelText;
  if (body.selectedElement) text += "\n" + SELECTED_ELEMENT_NOTE(body.selectedElement.loc, body.selectedElement.snippet);
  content.push({ type: "text", text });

  if (body.attachments.length && supportsVision(body.model)) {
    for (const a of body.attachments as Attachment[]) {
      if (!a.path.startsWith(`${user.id}/`) || !a.mediaType.startsWith("image/")) continue;
      const { data: signed } = await supabase.storage.from("attachments").createSignedUrl(a.path, 600);
      if (signed?.signedUrl) content.push({ type: "file", data: new URL(signed.signedUrl), mediaType: a.mediaType });
    }
  }

  const files: FileMap = (project.files as FileMap) ?? {};
  const knowledge = project.instructions?.trim() ? PROJECT_KNOWLEDGE(project.instructions) : "";
  // A plan for a project that is still the starter page is a full design plan.
  const system = plan
    ? isStarterApp(files["src/App.tsx"])
      ? `${DESIGN_PLAN_PROMPT}\n\n${DESIGN_PLAN_CHAT_SUFFIX}`
      : PLAN_SYSTEM_PROMPT
    : BUILD_SYSTEM_PROMPT;
  const hasImages = content.some((p) => p.type === "file");
  const userTurn: ModelMessage = { role: "user", content };

  /** One streamed attempt; if it fails before writing anything, the provider's backup models are tried. */
  const attempt = (primary: { ref: string; model: LanguageModel }, instructions: string, messages: ModelMessage[]) =>
    streamWithFallback({
      userId: user.id,
      primary,
      vision: hasImages,
      signal: req.signal,
      start: (model, ref, signal) => {
        const info = getModelInfo(ref);
        return streamText({
          model,
          instructions,
          messages,
          maxOutputTokens: plan ? Math.min(info?.maxOutputTokens ?? 8000, 8000) : (info?.maxOutputTokens ?? 16000),
          abortSignal: signal,
          maxRetries: 1,
          // Builds shouldn't sit in silent thinking for minutes; plans keep the model's default.
          ...(plan ? {} : { providerOptions: buildThinkingOptions(ref) }),
        });
      },
    });

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let full = "";
      let failure: AppError | null = null;
      let usage = null as Usage | null;
      let aborted = false;
      /** The model that actually answered (differs from the chosen one after a fallback). */
      let usedModel = body.model;
      let fallbackNote: string | null = null;

      const send = (s: string) => {
        try {
          controller.enqueue(encoder.encode(s));
        } catch {
          /* client went away */
        }
      };

      let primary: { ref: string; model: LanguageModel } = { ref: body.model, model: resolved.model };
      let instructions = `${system}${knowledge}\n\n${buildProjectContext(files, body.prompt)}`;
      let messages: ModelMessage[] = [...history, userTurn];

      for (let resumes = 0; ; resumes++) {
        failure = null;
        try {
          for await (const part of attempt(primary, instructions, messages)) {
            if (part.type === "fallback") {
              usedModel = part.to;
              fallbackNote = `${modelLabel(body.model)} ${part.reason.code === "overloaded" ? "is overloaded" : "is unavailable"} right now, so ${modelLabel(part.to)} answered instead.`;
            } else if (part.type === "text-delta") {
              full += part.text;
              send(part.text);
            } else if (part.type === "error") {
              failure = friendlyAIError(part.error, usedModel);
            } else if (part.type === "abort") {
              aborted = true;
            } else if (part.type === "finish") {
              usage = {
                inputTokens: (usage?.inputTokens ?? 0) + (part.totalUsage.inputTokens ?? 0),
                outputTokens: (usage?.outputTokens ?? 0) + (part.totalUsage.outputTokens ?? 0),
                finishReason: part.finishReason,
              };
            }
          }
        } catch (err) {
          if (req.signal.aborted) aborted = true;
          else failure = friendlyAIError(err, usedModel);
        }

        // Cut off part-way (provider dropped the stream, or the output limit)? Pick the work back up.
        if (aborted || plan || resumes >= MAX_RESUMES || !full.trim()) break;
        const reason = failure ? (RESUMABLE.has(failure.code) ? "error" : null) : usage?.finishReason === "length" ? "length" : null;
        if (!reason) break;
        const progress = fileProgress(full);
        if (reason === "length" && !progress.partial && full.includes("</forge-artifact>")) break; // finished its files; only prose was cut
        console.warn(`[chat] reply cut off (${failure?.code ?? "length"}); resuming with ${usedModel}`);
        try {
          primary = { ref: usedModel, model: (await resolveModel(user.id, usedModel)).model };
        } catch {
          break;
        }
        full += RESUME_MARK;
        send(RESUME_MARK);
        instructions = `${system}${knowledge}\n\n${buildProjectContext(applyResponse(full, files).files, body.prompt)}`;
        messages = [
          ...history,
          userTurn,
          { role: "assistant", content: compactForHistory(full) },
          { role: "user", content: RESUME_PROMPT({ reason, ...progress }) },
        ];
      }

      // ── Persist: apply the response to the project's files server-side ──
      const meta: Record<string, unknown> = { userMessageId: userMsg.id, usage };
      if (usedModel !== body.model) Object.assign(meta, { model: usedModel, fallbackNote });
      if (!failure && !aborted && !full.trim()) {
        failure = new AppError("unknown", "The model sent back an empty reply. Try again, or pick another model.");
      }
      if (!failure && usage?.finishReason === "content-filter") {
        failure = new AppError("content_filtered", "The provider stopped this reply because of its content policy. Try rephrasing the request.");
      }
      const errorTag = failure ? `<forge-error code="${failure.code}">${failure.message.replace(/</g, "‹")}</forge-error>` : "";
      try {
        if (errorTag) send(`\n${errorTag}`);

        // Plan mode never touches the code, even if a model ignores the instructions.
        const applied = plan ? { changed: [], deleted: [], files, title: null } : applyResponse(full, files);
        const status = failure ? "error" : aborted ? "aborted" : "complete";

        const { data: assistantMsg } = await supabase
          .from("messages")
          .insert({
            project_id: project.id,
            role: "assistant",
            content: full ? full + (errorTag ? `\n${errorTag}` : "") : errorTag,
            model: usedModel,
            usage,
            status,
            kind: storedKind,
          })
          .select("id")
          .single();
        meta.assistantMessageId = assistantMsg?.id;

        if (applied.changed.length || applied.deleted.length) {
          const nextFiles = withManagedFiles(applied.files);
          const label = applied.title || body.prompt.slice(0, 80);
          const { data: snap } = await supabase
            .from("snapshots")
            .insert({ project_id: project.id, message_id: assistantMsg?.id ?? null, label, files: nextFiles })
            .select("id, label, created_at, message_id")
            .single();

          const update: Record<string, unknown> = {
            files: nextFiles,
            model: body.model,
            current_snapshot_id: snap?.id ?? null,
          };
          if (project.title === TITLE_FALLBACK && applied.title) update.title = applied.title.slice(0, 80);
          await supabase.from("projects").update(update).eq("id", project.id);

          meta.snapshot = snap;
          if (update.title) meta.title = update.title;
        } else {
          await supabase.from("projects").update({ model: body.model }).eq("id", project.id);
        }
      } catch (err) {
        // The client still has the files; tell it to save them itself.
        console.error("[chat] persist failed", err);
        meta.persistError = true;
      }

      send(`<forge-meta data="${encodeURIComponent(JSON.stringify(meta))}" />`);
      try {
        controller.close();
      } catch {
        /* already closed */
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
});
