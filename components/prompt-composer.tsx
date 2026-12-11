"use client";

import { ArrowUpIcon, ImagePlusIcon, Loader2Icon, PaperclipIcon, SquareIcon, WandSparklesIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { ModelPicker } from "@/components/model-picker";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Availability } from "@/hooks/use-models";
import { supportsVision } from "@/lib/ai/registry";
import { streamEnhance } from "@/lib/enhance";
import { uploadAttachment } from "@/lib/projects";
import type { Attachment } from "@/lib/types";
import { cn } from "@/lib/utils";
import { notifyError } from "@/lib/notify";

type Props = {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  model: string;
  onModelChange: (m: string) => void;
  available?: Availability;
  customModels?: Record<string, string[]>;
  attachments?: Attachment[];
  onAttachmentsChange?: (a: Attachment[]) => void;
  busy?: boolean;
  onStop?: () => void;
  disabled?: boolean;
  /** Whether enhance + uploads are available (requires sign-in). */
  authed?: boolean;
  variant?: "hero" | "chat";
  placeholder?: string;
  /** Cycled with a typewriter effect while the box is empty (hero only). */
  placeholders?: string[];
  topSlot?: React.ReactNode;
  /** Accent for the send button and focus ring. */
  accent?: "brand" | "sky";
  inputId?: string;
  autoFocus?: boolean;
  /** Hero send button text and its keyboard hint (default "Build it" / "build"). */
  submitLabel?: string;
  submitHint?: string;
  /** Grounds "Sharpen" in an existing project (follow-up mode). */
  enhanceContext?: { projectId?: string; element?: { loc: string; snippet: string } };
};

const MAX_ATTACHMENTS = 5;

/** Types out each idea, pauses, deletes it, moves on. */
function useTypewriter(lines: string[] | undefined, active: boolean) {
  const [text, setText] = useState("");
  useEffect(() => {
    if (!lines?.length || !active) return;
    let line = 0;
    let i = 0;
    let deleting = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const full = lines[line];
      if (!deleting) {
        i++;
        setText(full.slice(0, i));
        if (i >= full.length) {
          deleting = true;
          timer = setTimeout(tick, 2200);
          return;
        }
        timer = setTimeout(tick, 28 + Math.random() * 40);
      } else {
        i -= 3;
        setText(full.slice(0, Math.max(0, i)));
        if (i <= 0) {
          deleting = false;
          i = 0;
          line = (line + 1) % lines.length;
          timer = setTimeout(tick, 350);
          return;
        }
        timer = setTimeout(tick, 14);
      }
    };
    timer = setTimeout(tick, 400);
    return () => clearTimeout(timer);
  }, [lines, active]);
  return text;
}

export function PromptComposer({
  value,
  onChange,
  onSubmit,
  model,
  onModelChange,
  available,
  customModels,
  attachments = [],
  onAttachmentsChange,
  busy,
  onStop,
  disabled,
  authed = true,
  variant = "chat",
  placeholder,
  placeholders,
  topSlot,
  accent = "brand",
  inputId,
  autoFocus,
  submitLabel = "Build it",
  submitHint = "build",
  enhanceContext,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [enhancing, setEnhancing] = useState(false);
  const enhanceAbort = useRef<AbortController | null>(null);
  const [dragging, setDragging] = useState(false);
  const [focused, setFocused] = useState(false);
  const vision = supportsVision(model);
  const canAttach = authed && !!onAttachmentsChange;
  const hero = variant === "hero";
  const typed = useTypewriter(placeholders, hero && !value);

  async function addFiles(files: FileList | File[]) {
    if (!canAttach) return;
    const list = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (!list.length) return;
    if (!vision) toast.info("This model can't see images — pick one marked with an eye to use them.");
    const room = MAX_ATTACHMENTS - attachments.length;
    if (room <= 0) return void toast.error(`You can attach up to ${MAX_ATTACHMENTS} images per message.`, { description: "Remove one to add another." });
    if (list.length > room) toast.info(`Only the first ${room} image${room === 1 ? "" : "s"} will be attached (max ${MAX_ATTACHMENTS}).`);
    setUploading((n) => n + Math.min(room, list.length));
    const added: Attachment[] = [];
    for (const f of list.slice(0, room)) {
      try {
        added.push(await uploadAttachment(f));
      } catch (err) {
        notifyError(err, { title: "Couldn't attach an image" });
      } finally {
        setUploading((n) => n - 1);
      }
    }
    onAttachmentsChange?.([...attachments, ...added]);
  }

  async function enhance() {
    if (enhancing) {
      enhanceAbort.current?.abort();
      return;
    }
    const original = value;
    if (!original.trim()) return;
    const ctrl = new AbortController();
    enhanceAbort.current = ctrl;
    setEnhancing(true);
    try {
      const result = await streamEnhance(
        {
          prompt: original,
          model,
          projectId: enhanceContext?.projectId,
          element: enhanceContext?.element,
          attachments: vision ? attachments.map(({ path, mediaType, name }) => ({ path, mediaType, name })) : [],
        },
        (text) => text && onChange(text),
        ctrl.signal,
      );
      onChange(result);
      toast.success(enhanceContext?.projectId ? "Request sharpened" : "Brief sharpened", {
        description: "Review it, tweak anything, then send.",
        action: { label: "Undo", onClick: () => onChange(original) },
      });
    } catch (err) {
      onChange(original);
      if (!ctrl.signal.aborted) notifyError(err, { title: "Couldn't sharpen the prompt", retry: () => void enhance() });
    } finally {
      enhanceAbort.current = null;
      setEnhancing(false);
    }
  }

  useEffect(() => () => enhanceAbort.current?.abort(), []);

  const canSend = !disabled && !busy && uploading === 0 && value.trim().length > 0;
  const shownPlaceholder = hero && placeholders?.length ? typed : (placeholder ?? "Describe what you want to build…");

  return (
    <div
      className={cn(
        "group/composer relative rounded-[1.35rem] border bg-card transition-all duration-300",
        focused && accent === "brand" && "border-brand/50 shadow-[0_0_0_5px_color-mix(in_oklch,var(--brand)_10%,transparent)]",
        focused && accent === "sky" && "border-sky-500/50 shadow-[0_0_0_5px_rgb(14_165_233/0.1)]",
        dragging && "border-brand border-dashed",
        hero && "shadow-[0_30px_80px_-40px_color-mix(in_oklch,var(--foreground)_45%,transparent)]",
        enhancing && "overflow-hidden",
      )}
      onDragOver={(e) => {
        if (!canAttach) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        if (!canAttach) return;
        e.preventDefault();
        setDragging(false);
        addFiles(e.dataTransfer.files);
      }}
    >
      {enhancing && (
        <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 overflow-hidden">
          <div className="h-full w-1/3 animate-[marquee_1.2s_linear_infinite] bg-brand" />
        </div>
      )}
      {hero && (
        <div className="flex items-center justify-between px-5 pt-4">
          <span className="label-mono flex items-center gap-2">
            <span className="size-1.5 rounded-full bg-brand" /> New brief
          </span>
          <span className="label-mono hidden sm:inline">⏎ {submitHint} · ⇧⏎ new line</span>
        </div>
      )}
      {topSlot}
      {dragging && (
        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center rounded-[1.35rem] bg-brand/5">
          <span className="label-mono text-brand">Drop screenshots to reference them</span>
        </div>
      )}
      {(attachments.length > 0 || uploading > 0) && (
        <div className="flex flex-wrap gap-2 px-4 pt-3">
          {attachments.map((a) => (
            <div key={a.path} className="group relative size-16 overflow-hidden rounded-xl border bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {a.url ? <img src={a.url} alt={a.name} className="size-full object-cover" /> : null}
              <button
                type="button"
                onClick={() => onAttachmentsChange?.(attachments.filter((x) => x.path !== a.path))}
                className="absolute right-1 top-1 rounded-full bg-black/70 p-0.5 text-white opacity-0 transition group-hover:opacity-100"
                aria-label={`Remove ${a.name}`}
              >
                <XIcon className="size-3" />
              </button>
            </div>
          ))}
          {Array.from({ length: uploading }).map((_, i) => (
            <div key={i} className="grid size-16 place-items-center rounded-xl border border-dashed bg-muted/50">
              <Loader2Icon className="size-4 animate-spin text-muted-foreground" />
            </div>
          ))}
        </div>
      )}
      <textarea
        id={inputId}
        value={value}
        autoFocus={autoFocus}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => onChange(e.target.value)}
        onPaste={(e) => {
          const files = Array.from(e.clipboardData.files);
          if (files.length) {
            e.preventDefault();
            addFiles(files);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (canSend) onSubmit();
          }
        }}
        placeholder={shownPlaceholder}
        disabled={disabled}
        readOnly={enhancing}
        rows={hero ? 3 : 2}
        className={cn(
          "block w-full resize-none bg-transparent outline-none placeholder:text-muted-foreground/60",
          hero
            ? "min-h-[104px] max-h-[320px] px-5 pt-3 text-[17px] leading-relaxed"
            : "min-h-[60px] max-h-[240px] px-4 pt-3.5 text-[14.5px] leading-relaxed",
        )}
        style={{ fieldSizing: "content" } as React.CSSProperties}
      />
      <div className={cn("flex items-center gap-0.5 pb-2.5 pt-1", hero ? "px-3" : "px-2")}>
        <ModelPicker value={model} onChange={onModelChange} available={available} customModels={customModels} />
        <span className="mx-1 h-4 w-px bg-border" />
        {canAttach && (
          <>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                if (e.target.files) addFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-sm" onClick={() => fileRef.current?.click()} aria-label="Attach image" className="text-muted-foreground">
                  {hero ? <ImagePlusIcon /> : <PaperclipIcon />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>Attach a screenshot or mockup — paste & drop work too</TooltipContent>
            </Tooltip>
          </>
        )}
        {authed && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                onClick={enhance}
                disabled={!enhancing && (!value.trim() || busy)}
                aria-label={enhancing ? "Stop sharpening" : "Sharpen prompt"}
                className={cn("text-muted-foreground", enhancing && "text-brand")}
              >
                {enhancing ? <Loader2Icon className="animate-spin" /> : <WandSparklesIcon />}
                <span className="hidden sm:inline">{enhancing ? "Sharpening… stop" : "Sharpen"}</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {enhanceContext?.projectId
                ? "Rewrite your request into precise, file-aware instructions"
                : "Turn a rough idea into a detailed build brief — palette, sections, copy"}
            </TooltipContent>
          </Tooltip>
        )}
        <div className="ml-auto">
          {busy && onStop ? (
            <Button size="sm" variant="secondary" onClick={onStop} aria-label="Stop generating" className="rounded-full">
              <SquareIcon className="size-3 fill-current" /> Stop
            </Button>
          ) : (
            <Button
              size={hero ? "default" : "icon-sm"}
              onClick={onSubmit}
              disabled={!canSend}
              className={cn(
                "rounded-full text-brand-foreground transition disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100",
                accent === "brand" ? "bg-brand hover:bg-brand/90" : "bg-sky-500 text-white hover:bg-sky-500/90",
                hero && "h-9 px-4",
              )}
              aria-label={hero ? submitLabel : "Send"}
            >
              {busy ? <Loader2Icon className="animate-spin" /> : hero ? null : <ArrowUpIcon />}
              {hero && (busy ? "Starting" : submitLabel)}
              {hero && !busy && <ArrowUpIcon className="rotate-45" />}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
