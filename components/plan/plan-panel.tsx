"use client";

import {
  AlertTriangleIcon,
  CheckIcon,
  CopyIcon,
  HammerIcon,
  LightbulbIcon,
  Loader2Icon,
  PencilIcon,
  RotateCcwIcon,
  RotateCwIcon,
  SendIcon,
  SquareIcon,
  Undo2Icon,
  XIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { getModelInfo } from "@/lib/ai/registry";
import { cn } from "@/lib/utils";

export type PlanState = {
  brief: string;
  model: string;
  /** Current plan text (streams in). */
  text: string;
  status: "streaming" | "ready" | "error";
  error?: string;
  /** Earlier versions, newest last, for "Undo revision". */
  versions: string[];
  /** What the current stream is doing. */
  action: "draft" | "revise";
};

type Props = {
  plan: PlanState;
  accepting: boolean;
  onAccept: () => void;
  onRevise: (feedback: string) => void;
  onRetry: () => void;
  onStop: () => void;
  onDiscard: () => void;
  onEdit: (text: string) => void;
  onUndo: () => void;
};

const QUICK_CHANGES = ["Make it bolder and more colourful", "Simpler — fewer sections", "Add a dark mode", "Different fonts"];

/**
 * The design plan prepared on the starting page: streams in, can be revised
 * with feedback or edited by hand, and becomes the first build once accepted.
 */
export function PlanPanel({ plan, accepting, onAccept, onRevise, onRetry, onStop, onDiscard, onEdit, onUndo }: Props) {
  const [feedback, setFeedback] = useState("");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(plan.text);
  const [copied, setCopied] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const streaming = plan.status === "streaming";
  const ready = plan.status === "ready";
  const version = plan.versions.length + 1;
  const model = getModelInfo(plan.model)?.label ?? plan.model.split(":").pop();
  const swatches = useMemo(() => [...new Set((plan.text.match(/#[0-9a-fA-F]{6}(?![0-9a-fA-F])/g) ?? []).map((h) => h.toUpperCase()))].slice(0, 8), [plan.text]);

  // Bring the plan into view when it starts.
  useEffect(() => {
    rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  function sendFeedback(text = feedback) {
    if (!text.trim() || !ready) return;
    onRevise(text.trim());
    setFeedback("");
  }

  async function copy() {
    await navigator.clipboard.writeText(plan.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <section
      ref={rootRef}
      aria-label="Design plan"
      className="animate-rise mt-6 scroll-mt-24 overflow-hidden rounded-[1.35rem] border border-sky-500/30 bg-card text-left shadow-[0_30px_80px_-50px_rgb(14_165_233/0.6)]"
    >
      {/* Header */}
      <div className="flex items-center gap-2 border-b bg-sky-500/5 px-4 py-2.5">
        <span className="grid size-7 place-items-center rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400">
          <LightbulbIcon className="size-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">
            Design plan <span className="font-mono text-[11px] text-muted-foreground">v{version}</span>
          </p>
          <p className="truncate text-[11.5px] text-muted-foreground">
            {streaming
              ? plan.action === "revise"
                ? "Revising with your changes…"
                : "Drafting the pages, palette, type and interactions…"
              : ready
                ? "Review it. Ask for changes, or build it when you're happy."
                : "The plan couldn't be finished."}
            {model ? ` · ${model}` : ""}
          </p>
        </div>
        {ready && !editing && (
          <>
            {plan.versions.length > 0 && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button size="icon-sm" variant="ghost" onClick={onUndo} aria-label="Undo last revision" className="text-muted-foreground">
                    <Undo2Icon />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Back to v{version - 1}</TooltipContent>
              </Tooltip>
            )}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => {
                    setDraft(plan.text);
                    setEditing(true);
                  }}
                  aria-label="Edit the plan"
                  className="text-muted-foreground"
                >
                  <PencilIcon />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Edit the plan yourself</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button size="icon-sm" variant="ghost" onClick={copy} aria-label="Copy the plan" className="text-muted-foreground">
                  {copied ? <CheckIcon /> : <CopyIcon />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>Copy as Markdown</TooltipContent>
            </Tooltip>
          </>
        )}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button size="icon-sm" variant="ghost" onClick={onDiscard} aria-label="Discard the plan" className="text-muted-foreground" disabled={accepting}>
              <XIcon />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Discard the plan</TooltipContent>
        </Tooltip>
      </div>

      {/* Body */}
      {editing ? (
        <div className="space-y-2 p-4">
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="min-h-[360px] resize-y bg-background font-mono text-[12.5px] leading-relaxed"
            aria-label="Plan (Markdown)"
            autoFocus
          />
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" className="rounded-full" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              className="rounded-full"
              disabled={!draft.trim()}
              onClick={() => {
                onEdit(draft.trim());
                setEditing(false);
              }}
            >
              <CheckIcon /> Save changes
            </Button>
          </div>
        </div>
      ) : (
        <div className="max-h-[min(70vh,720px)] overflow-y-auto px-5 py-4">
          {swatches.length >= 2 && (
            <div className="mb-4 flex flex-wrap gap-1.5" aria-label="Palette">
              {swatches.map((hex) => (
                <span key={hex} className="flex items-center gap-1.5 rounded-full border bg-background py-0.5 pl-0.5 pr-2 font-mono text-[10.5px] text-muted-foreground">
                  <span className="size-4 rounded-full border border-black/10" style={{ background: hex }} />
                  {hex}
                </span>
              ))}
            </div>
          )}
          {plan.text ? (
            <div className="prose-chat prose-plan text-[14px] leading-relaxed text-foreground/90">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{plan.text}</ReactMarkdown>
              {streaming && <span className="ml-0.5 inline-block h-4 w-1.5 translate-y-0.5 animate-pulse rounded-sm bg-sky-500" aria-hidden />}
            </div>
          ) : streaming ? (
            <div className="space-y-3 py-2" aria-label="Preparing the plan">
              <div className="shimmer-text text-sm">Reading your brief…</div>
              {[82, 64, 90, 55, 74].map((w, i) => (
                <div key={i} className="h-3 animate-pulse rounded-full bg-muted" style={{ width: `${w}%`, animationDelay: `${i * 120}ms` }} />
              ))}
            </div>
          ) : null}

          {plan.status === "error" && (
            <div role="alert" className="mt-3 flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm">
              <AlertTriangleIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
              <div className="min-w-0 flex-1">
                <p className="text-destructive">{plan.error}</p>
                {plan.text && <p className="mt-1 text-[12.5px] text-muted-foreground">The plan above is from before the error.</p>}
              </div>
              <Button size="xs" variant="outline" className="rounded-full" onClick={onRetry}>
                <RotateCwIcon /> Retry
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Footer */}
      {!editing && (
        <div className="space-y-3 border-t bg-surface/60 p-3">
          {streaming ? (
            <div className="flex items-center gap-2 px-1">
              <Loader2Icon className="size-4 animate-spin text-sky-500" />
              <span className="flex-1 text-sm text-muted-foreground">Writing the plan — nothing is built until you accept it.</span>
              <Button size="sm" variant="secondary" className="rounded-full" onClick={onStop}>
                <SquareIcon className="size-3 fill-current" /> Stop
              </Button>
            </div>
          ) : (
            <>
              {ready && (
                <div className="flex flex-wrap gap-1.5 px-1">
                  {QUICK_CHANGES.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendFeedback(q)}
                      className="rounded-full border bg-card px-2.5 py-1 text-[12px] text-muted-foreground transition hover:border-sky-500/50 hover:text-foreground"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <form
                  className="flex min-w-0 flex-1 items-center gap-1 rounded-full border bg-background py-1 pl-4 pr-1 focus-within:border-sky-500/50"
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendFeedback();
                  }}
                >
                  <input
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder="Ask for changes — e.g. add a pricing page, warmer colours…"
                    disabled={!ready || accepting}
                    className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/70"
                    aria-label="Changes to the plan"
                  />
                  <Button type="submit" size="sm" variant="ghost" className="rounded-full" disabled={!feedback.trim() || !ready || accepting}>
                    <SendIcon /> Revise
                  </Button>
                </form>
                {plan.status === "error" && !plan.text ? (
                  <Button className="rounded-full" variant="outline" onClick={onDiscard}>
                    <RotateCcwIcon /> Start over
                  </Button>
                ) : (
                  <Button
                    onClick={onAccept}
                    disabled={!plan.text.trim() || accepting}
                    className={cn("rounded-full bg-brand text-brand-foreground hover:bg-brand/90", "h-10 px-5")}
                  >
                    {accepting ? <Loader2Icon className="animate-spin" /> : <HammerIcon />}
                    {accepting ? "Starting the build…" : "Looks good — build it"}
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
