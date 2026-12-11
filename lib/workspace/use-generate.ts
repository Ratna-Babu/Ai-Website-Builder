"use client";

import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { ArtifactParser } from "@/lib/artifact/parser";
import type { Attachment, MessageKind, SnapshotSummary, Usage } from "@/lib/types";
import { AppError, errorFromResponse, toAppError, type ErrorCode } from "@/lib/errors";
import { notifyError } from "@/lib/notify";
import { isStarterApp } from "@/lib/template/files";
import { runtime } from "@/lib/webcontainer/runtime";
import { useWorkbench } from "@/stores/workbench";

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  attachments: Attachment[];
  model?: string | null;
  status?: "complete" | "error" | "aborted";
  kind?: MessageKind;
  usage?: Usage | null;
  streaming?: boolean;
  created_at?: string;
};

/** `continue` asks the model to finish a reply that hit its output limit. */
export type SendKind = MessageKind | "continue";

export type SendOptions = {
  prompt: string;
  model: string;
  kind?: SendKind;
  attachments?: Attachment[];
  selectedElement?: { loc: string; snippet: string };
};

export type DoneInfo = { changed: boolean; kind: SendKind; status: ChatMessage["status"] };

type Meta = {
  userMessageId?: string;
  assistantMessageId?: string;
  snapshot?: SnapshotSummary | null;
  title?: string;
  usage?: Usage | null;
  /** Set when the chosen model failed and a backup model answered. */
  model?: string;
  fallbackNote?: string | null;
  /** The server couldn't store the result; the client must save the files itself. */
  persistError?: boolean;
};

type Args = {
  projectId: string;
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  flushSave: () => Promise<void>;
  onSnapshot: (s: SnapshotSummary) => void;
  onTitle: (t: string) => void;
  onDone?: (info: DoneInfo) => void;
};

const tempId = () => `tmp-${Math.random().toString(36).slice(2)}`;

function visibleText(opts: SendOptions) {
  if (opts.kind === "fix") return `Fix this error:\n\n${opts.prompt.slice(0, 600)}`;
  if (opts.kind === "continue") return "Continue where you left off.";
  return opts.prompt;
}

export function useGenerate({ projectId, setMessages, flushSave, onSnapshot, onTitle, onDone }: Args) {
  const abortRef = useRef<AbortController | null>(null);
  const [generating, setGenerating] = useState(false);

  const stop = useCallback(() => abortRef.current?.abort(), []);

  const send = useCallback(
    async (opts: SendOptions) => {
      if (abortRef.current) return;
      const wb = useWorkbench.getState();
      await flushSave();

      const kind = opts.kind ?? "build";
      const plan = kind === "plan";
      const storedKind: MessageKind = kind === "continue" ? "build" : kind;
      const userId = tempId();
      const asstId = tempId();
      const now = new Date().toISOString();
      setMessages((m) => [
        ...m,
        { id: userId, role: "user", content: visibleText(opts), attachments: opts.attachments ?? [], kind: storedKind, created_at: now },
        { id: asstId, role: "assistant", content: "", attachments: [], model: opts.model, streaming: true, kind: storedKind, created_at: now },
      ]);

      const controller = new AbortController();
      abortRef.current = controller;
      setGenerating(true);
      // A first build replaces the starter page; the preview shows progress instead of the placeholder.
      const freshBuild = !plan && isStarterApp(wb.files["src/App.tsx"]);
      wb.set({ generating: true, freshBuild, errors: [] });

      // Files as they were before this turn — used to roll back a half-written file.
      const before = { ...wb.files };
      let raw = "";
      let changed = false;
      let persisted = false;
      let streamError: AppError | null = null;
      let flushTimer: ReturnType<typeof setTimeout> | null = null;
      const pendingDeltas = new Map<string, string>();

      const updateMessage = (patch: Partial<ChatMessage>) =>
        setMessages((list) => list.map((msg) => (msg.id === asstId ? { ...msg, ...patch } : msg)));

      const flushUI = () => {
        flushTimer = null;
        const store = useWorkbench.getState();
        if (pendingDeltas.size) {
          const files = { ...store.files };
          for (const [p, d] of pendingDeltas) files[p] = (files[p] ?? "") + d;
          pendingDeltas.clear();
          store.setAllFiles(files);
        }
        updateMessage({ content: raw });
      };
      const scheduleUI = () => {
        if (!flushTimer) flushTimer = setTimeout(flushUI, 60);
      };

      const parser = new ArtifactParser();
      const handle = (events: ReturnType<ArtifactParser["push"]>) => {
        const store = useWorkbench.getState();
        for (const e of events) {
          // Plan mode is read-only: ignore any file operations a model emits anyway.
          if (plan && (e.type === "file-open" || e.type === "file-delta" || e.type === "file-close" || e.type === "delete")) continue;
          switch (e.type) {
            case "file-open":
              flushUI();
              store.setFile(e.path, "");
              store.set({ streamingPath: e.path, selectedPath: e.path });
              break;
            case "file-delta":
              pendingDeltas.set(e.path, (pendingDeltas.get(e.path) ?? "") + e.delta);
              break;
            case "file-close":
              pendingDeltas.delete(e.path);
              if (e.partial) {
                // Never leave a half-written file behind.
                if (before[e.path] !== undefined) store.setFile(e.path, before[e.path]);
                else store.deleteFile(e.path);
              } else {
                store.setFile(e.path, e.content);
                if (before[e.path] !== e.content) changed = true;
                runtime.writeFile(e.path, e.content).catch((err) => console.error(err));
              }
              store.set({ streamingPath: null });
              break;
            case "delete":
              store.deleteFile(e.path);
              changed = true;
              runtime.deleteFile(e.path).catch(() => {});
              break;
            case "error":
              // Also shown in the chat, with its own actions; the toast is raised once the stream ends.
              streamError = new AppError((e.code as ErrorCode | undefined) ?? "unknown", e.message);
              break;
            case "meta": {
              const meta = e.data as Meta;
              persisted = !meta.persistError;
              setMessages((list) =>
                list.map((msg) =>
                  msg.id === userId && meta.userMessageId
                    ? { ...msg, id: meta.userMessageId }
                    : msg.id === asstId
                      ? { ...msg, id: meta.assistantMessageId ?? msg.id, usage: meta.usage ?? null, model: meta.model ?? msg.model }
                      : msg,
                ),
              );
              if (meta.fallbackNote) toast.info(meta.fallbackNote, { description: "Your selected model is unchanged. It will be tried first next time." });
              if (meta.snapshot) onSnapshot(meta.snapshot);
              if (meta.title) onTitle(meta.title);
              break;
            }
          }
        }
      };

      let status: ChatMessage["status"] = "complete";
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            projectId,
            prompt: opts.prompt,
            model: opts.model,
            kind,
            attachments: (opts.attachments ?? []).map(({ path, mediaType, name }) => ({ path, mediaType, name })),
            selectedElement: opts.selectedElement,
          }),
        });

        if (!res.ok || !res.body) {
          const err = res.ok ? new AppError("server", "The server sent an empty response. Try again.") : await errorFromResponse(res, "The request failed");
          raw = `<forge-error code="${err.code}">${err.message.replace(/</g, "‹")}</forge-error>`;
          status = "error";
          persisted = true; // nothing changed
          notifyError(err);
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          raw += chunk;
          handle(parser.push(chunk));
          scheduleUI();
        }
        raw += decoder.decode();
        if (streamError) {
          status = "error";
          notifyError(streamError, { title: "The build stopped" });
        }
      } catch (err) {
        if (controller.signal.aborted) status = "aborted";
        else {
          status = "error";
          // Usually the connection dropped mid-stream; whatever was finished is kept.
          const e = toAppError(err);
          const msg =
            e.code === "offline" || e.code === "network" ? "The connection dropped while generating. Finished files were kept — retry to continue." : e.message;
          notifyError(new AppError(e.code, msg));
          raw += `\n<forge-error code="${e.code}">${msg.replace(/</g, "‹")}</forge-error>`;
        }
      } finally {
        handle(parser.end());
        if (flushTimer) clearTimeout(flushTimer);
        flushUI();
        updateMessage({ content: raw, streaming: false, status });
        abortRef.current = null;
        setGenerating(false);
        const store = useWorkbench.getState();
        store.set({ generating: false, streamingPath: null }); // freshBuild is cleared by the workspace once the preview has refreshed
        // The server stored the same result: treat the current files as saved.
        // Otherwise (aborted, dropped connection, server failed to persist) autosave them now.
        if (persisted && status !== "aborted") store.markSaved();
        else if (changed) void flushSave();
        onDone?.({ changed, kind, status });
      }
    },
    [projectId, setMessages, flushSave, onSnapshot, onTitle, onDone],
  );

  return { send, stop, generating };
}
