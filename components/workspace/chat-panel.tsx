"use client";

import { BugIcon, HammerIcon, LightbulbIcon, MousePointerClickIcon, WrenchIcon, XIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { IdeaGallery } from "@/components/idea-gallery";
import { PromptComposer } from "@/components/prompt-composer";
import { ChatActionsContext, type ChatActions } from "@/components/workspace/chat-context";
import { MessageItem } from "@/components/workspace/message-item";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Availability } from "@/hooks/use-models";
import type { Attachment, SnapshotSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { ChatMessage, SendOptions } from "@/lib/workspace/use-generate";
import { useWorkbench } from "@/stores/workbench";

type Props = {
  projectId: string;
  messages: ChatMessage[];
  imageUrls: Record<string, string>;
  generating: boolean;
  send: (o: SendOptions) => void;
  stop: () => void;
  model: string;
  setModel: (m: string) => void;
  available?: Availability;
  customModels?: Record<string, string[]>;
  snapshots: SnapshotSummary[];
  currentSnapshotId: string | null;
  onRestore: (s: SnapshotSummary) => void;
  onShowDiff: (snapshotId: string) => void;
  autoFix: boolean;
  onAutoFixChange: (v: boolean) => void;
};

type Mode = "build" | "plan";
const INPUT_ID = "chat-composer";

export function ChatPanel({
  projectId,
  messages,
  imageUrls,
  generating,
  send,
  stop,
  model,
  setModel,
  available,
  customModels,
  snapshots,
  currentSnapshotId,
  onRestore,
  onShowDiff,
  autoFix,
  onAutoFixChange,
}: Props) {
  const [prompt, setPrompt] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [mode, setMode] = useState<Mode>("build");
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const errors = useWorkbench((s) => s.errors);
  const chatElement = useWorkbench((s) => s.chatElement);
  const setWb = useWorkbench((s) => s.set);
  const clearErrors = useWorkbench((s) => s.clearErrors);

  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const sendNow = useCallback(
    (o: SendOptions) => {
      stickToBottom.current = true;
      send(o);
    },
    [send],
  );

  function submit() {
    if (!prompt.trim()) return;
    sendNow({
      prompt,
      model,
      kind: mode,
      attachments,
      selectedElement: chatElement ? { loc: chatElement.loc, snippet: chatElement.snippet } : undefined,
    });
    setPrompt("");
    setAttachments([]);
    setWb({ chatElement: null });
  }

  function fix() {
    sendNow({ prompt: errors.join("\n\n---\n\n"), model, kind: "fix" });
    clearErrors();
  }

  const enhanceContext = useMemo(
    () => ({ projectId, element: chatElement ? { loc: chatElement.loc, snippet: chatElement.snippet } : undefined }),
    [projectId, chatElement],
  );

  const lastAssistantId = useMemo(() => [...messages].reverse().find((m) => m.role === "assistant")?.id ?? null, [messages]);

  const actions = useMemo<ChatActions>(() => {
    const snapshotByMessage: Record<string, SnapshotSummary> = {};
    const versionOf: Record<string, number> = {};
    snapshots.forEach((s, i) => {
      versionOf[s.id] = snapshots.length - i;
      if (s.message_id) snapshotByMessage[s.message_id] = s;
    });
    return {
      snapshotByMessage,
      versionOf,
      currentSnapshotId,
      lastAssistantId,
      busy: generating,
      restore: onRestore,
      showDiff: onShowDiff,
      retry: (assistantId) => {
        const idx = messages.findIndex((m) => m.id === assistantId);
        const user = [...messages.slice(0, idx)].reverse().find((m) => m.role === "user");
        if (!user) return;
        sendNow({ prompt: user.content, model, kind: user.kind === "plan" ? "plan" : "build", attachments: user.attachments });
      },
      continueReply: () => sendNow({ prompt: "continue", model, kind: "continue" }),
      buildPlan: () => {
        setMode("build");
        sendNow({ prompt: "Build the plan above.", model, kind: "build" });
      },
      fillPrompt: (text) => {
        setPrompt(text);
        requestAnimationFrame(() => {
          const el = document.getElementById(INPUT_ID) as HTMLTextAreaElement | null;
          el?.focus();
          el?.setSelectionRange(text.length, text.length);
        });
      },
    };
  }, [snapshots, currentSnapshotId, lastAssistantId, generating, onRestore, onShowDiff, messages, sendNow, model]);

  const plan = mode === "plan";

  return (
    <ChatActionsContext.Provider value={actions}>
      <div className="flex h-full flex-col">
        <div
          ref={scrollRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          }}
          className="flex-1 overflow-y-auto px-5 py-6"
        >
          {messages.length === 0 ? (
            <div className="animate-rise pt-6">
              <div className="label-mono">Empty canvas</div>
              <h2 className="font-display mt-2 text-4xl leading-none">
                Start with a <em className="text-ember">brief</em>.
              </h2>
              <p className="mt-3 text-sm text-muted-foreground">
                Describe the app, paste a screenshot, or borrow one of these. Not sure yet? Switch to{" "}
                <button onClick={() => setMode("plan")} className="font-medium text-sky-600 underline-offset-2 hover:underline dark:text-sky-400">
                  Plan
                </button>{" "}
                and think it through first.
              </p>
              <IdeaGallery layout="list" count={5} className="mt-6" onPick={(idea) => actions.fillPrompt(idea.prompt)} />
            </div>
          ) : (
            <div className="relative ml-1.5 space-y-8 border-l border-dashed pl-5">
              {messages.map((m) => (
                <MessageItem key={m.id} message={m} imageUrls={imageUrls} />
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2 p-3 pt-0">
          {errors.length > 0 && !generating && (
            <div className="animate-rise flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm">
              <BugIcon className="size-4 shrink-0 text-amber-500" />
              <span className="label-mono text-amber-600 dark:text-amber-400">Error</span>
              <span className="min-w-0 flex-1 truncate" title={errors[errors.length - 1]}>
                {errors[errors.length - 1].split("\n")[0]}
              </span>
              <Button size="xs" onClick={fix} className="rounded-full bg-amber-500 text-white hover:bg-amber-500/90">
                Fix with AI
              </Button>
              <Button size="icon-xs" variant="ghost" onClick={clearErrors} aria-label="Dismiss error">
                <XIcon />
              </Button>
            </div>
          )}

          <div className="flex items-center gap-2 px-1">
            <div className="flex rounded-full border bg-surface p-0.5" role="radiogroup" aria-label="Chat mode">
              {(
                [
                  { id: "build", label: "Build", icon: HammerIcon, tip: "Writes and changes code" },
                  { id: "plan", label: "Plan", icon: LightbulbIcon, tip: "Discuss, debug or plan — no code changes" },
                ] as const
              ).map((m) => (
                <Tooltip key={m.id}>
                  <TooltipTrigger asChild>
                    <button
                      role="radio"
                      aria-checked={mode === m.id}
                      onClick={() => setMode(m.id)}
                      className={cn(
                        "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium text-muted-foreground transition",
                        mode === m.id && m.id === "build" && "bg-brand text-brand-foreground",
                        mode === m.id && m.id === "plan" && "bg-sky-500 text-white",
                      )}
                    >
                      <m.icon className="size-3" /> {m.label}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>{m.tip}</TooltipContent>
                </Tooltip>
              ))}
            </div>
            <Tooltip>
              <TooltipTrigger asChild>
                <label className="ml-auto flex cursor-pointer items-center gap-2 text-[12px] text-muted-foreground">
                  <WrenchIcon className={cn("size-3", autoFix && "text-signal")} />
                  Auto-fix
                  <Switch checked={autoFix} onCheckedChange={onAutoFixChange} className="scale-75" aria-label="Auto-fix errors" />
                </label>
              </TooltipTrigger>
              <TooltipContent className="max-w-60">
                When a build leaves the preview with an error, ask the AI to fix it automatically (up to 2 attempts).
              </TooltipContent>
            </Tooltip>
          </div>

          <PromptComposer
            inputId={INPUT_ID}
            enhanceContext={enhanceContext}
            accent={plan ? "sky" : "brand"}
            value={prompt}
            onChange={setPrompt}
            onSubmit={submit}
            model={model}
            onModelChange={setModel}
            available={available}
            customModels={customModels}
            attachments={attachments}
            onAttachmentsChange={setAttachments}
            busy={generating}
            onStop={stop}
            placeholder={
              plan
                ? "Ask a question or describe a change to plan — nothing gets edited…"
                : messages.length
                  ? "Ask for changes…"
                  : "Describe what you want to build…"
            }
            topSlot={
              chatElement ? (
                <div className="flex items-center gap-2 border-b px-3 py-2 text-xs">
                  <MousePointerClickIcon className="size-3.5 text-brand" />
                  <span className="text-muted-foreground">Editing</span>
                  <code className="rounded bg-brand/10 px-1.5 py-0.5 text-brand">&lt;{chatElement.tag}&gt;</code>
                  <span className="truncate text-muted-foreground">{chatElement.loc}</span>
                  <button className="ml-auto text-muted-foreground hover:text-foreground" onClick={() => setWb({ chatElement: null })} aria-label="Detach element">
                    <XIcon className="size-3.5" />
                  </button>
                </div>
              ) : null
            }
          />
        </div>
      </div>
    </ChatActionsContext.Provider>
  );
}
