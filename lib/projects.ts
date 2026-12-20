"use client";

import { nanoid } from "nanoid";

import { createClient } from "@/lib/supabase/client";
import { TEMPLATE_FILES } from "@/lib/template/files";
import type { Attachment, FileMap } from "@/lib/types";
import { AppError, friendlyDbError, networkError } from "@/lib/errors";

/** A prompt handed from the starting page to a new workspace. `plan` asks for a design plan first. */
export type PendingPrompt = { prompt: string; model: string; attachments: Attachment[]; kind?: "build" | "plan" };

/** Shown in the thread when a plan approved on the starting page is built. */
export const BUILD_APPROVED_PLAN = "Build the plan above.";

const DRAFT_KEY = "forgely:draft";
const pendingKey = (id: string) => `forgely:pending:${id}`;

export async function createProject(opts: { title?: string; files?: FileMap; forkedFrom?: string } = {}) {
  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (!user) {
    if (authError && /fetch|network/i.test(authError.message)) throw networkError();
    throw new AppError("unauthenticated", "You’re signed out (or your session expired). Sign in to continue.", 401);
  }
  const { data, error } = await supabase
    .from("projects")
    .insert({
      owner_id: user.id,
      title: opts.title ?? "Untitled project",
      files: opts.files ?? TEMPLATE_FILES,
      forked_from: opts.forkedFrom ?? null,
      // Shared to Explore by default; the owner can make it private from Share.
      // Explore only lists it once it has been built at least once.
      visibility: "public",
      share_slug: nanoid(10),
      listed: true,
    })
    .select("id")
    .single();
  if (error) throw friendlyDbError(error, "create a project");
  return data.id as string;
}

/**
 * Start a project from a plan approved on the starting page. The brief and the
 * plan are stored as the project's first exchange (plan mode), so the
 * workspace shows them and the build turn sees the plan in its history.
 * Returns the project id and the pending build to send.
 */
export async function createProjectFromPlan(opts: {
  brief: string;
  plan: string;
  model: string;
  attachments: Attachment[];
  title?: string | null;
}): Promise<{ id: string; pending: PendingPrompt }> {
  const id = await createProject({ title: opts.title ?? undefined });
  const supabase = createClient();
  const stored = opts.attachments.map(({ path, mediaType, name }) => ({ path, mediaType, name }));
  // Sequential inserts, so the server timestamps keep brief → plan order.
  const first = await supabase
    .from("messages")
    .insert({ project_id: id, role: "user", content: opts.brief, attachments: stored, model: opts.model, kind: "plan" });
  const second = first.error
    ? first
    : await supabase
        .from("messages")
        .insert({ project_id: id, role: "assistant", content: opts.plan, model: opts.model, kind: "plan", status: "complete" });
  if (first.error || second.error) {
    // Couldn't store the exchange (e.g. an older schema): send the plan with the build instead.
    console.warn("[plan] couldn't store the approved plan", first.error ?? second.error);
    return {
      id,
      pending: {
        prompt: `${opts.brief}

Build it following this approved design plan exactly:

${opts.plan}`,
        model: opts.model,
        attachments: opts.attachments,
        kind: "build",
      },
    };
  }
  return { id, pending: { prompt: BUILD_APPROVED_PLAN, model: opts.model, attachments: opts.attachments, kind: "build" } };
}

export function setPending(projectId: string, p: PendingPrompt) {
  sessionStorage.setItem(pendingKey(projectId), JSON.stringify(p));
}

export function takePending(projectId: string): PendingPrompt | null {
  const raw = sessionStorage.getItem(pendingKey(projectId));
  if (!raw) return null;
  sessionStorage.removeItem(pendingKey(projectId));
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** Prompt typed while logged out — replayed after sign-in via /new. */
export type Draft = { prompt: string; model: string; kind?: "build" | "plan" };

export function saveDraft(d: Draft) {
  localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
}

export function takeDraft(): Draft | null {
  const raw = localStorage.getItem(DRAFT_KEY);
  if (!raw) return null;
  localStorage.removeItem(DRAFT_KEY);
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function uploadAttachment(file: File): Promise<Attachment> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new AppError("unauthenticated", "Sign in to attach images.", 401);
  if (!file.type.startsWith("image/")) throw new AppError("invalid_input", `“${file.name}” isn't an image. Attach PNG, JPG, WebP or GIF files.`);
  if (file.size > 8 * 1024 * 1024) {
    throw new AppError("too_large", `“${file.name}” is ${(file.size / 1024 / 1024).toFixed(1)} MB. Images must be under 8 MB.`, 413);
  }
  const ext = file.name.split(".").pop()?.toLowerCase() || "png";
  const path = `${user.id}/${nanoid(12)}.${ext}`;
  const { error } = await supabase.storage.from("attachments").upload(path, file, { contentType: file.type });
  if (error) throw friendlyDbError(error, `upload “${file.name}”`);
  return { path, mediaType: file.type, name: file.name, url: URL.createObjectURL(file) };
}

export async function signedUrls(paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const { data } = await createClient().storage.from("attachments").createSignedUrls(paths, 3600);
  const out: Record<string, string> = {};
  for (const d of data ?? []) if (d.path && d.signedUrl) out[d.path] = d.signedUrl;
  return out;
}
