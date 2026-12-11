"use client";

import { formatDistanceToNowStrict } from "date-fns";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CheckIcon,
  CopyIcon,
  FastForwardIcon,
  GitCompareIcon,
  HammerIcon,
  LightbulbIcon,
  Loader2Icon,
  MinusIcon,
  RotateCcwIcon,
  RotateCwIcon,
  SparklesIcon,
  WrenchIcon,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { memo, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { useChatActions } from "@/components/workspace/chat-context";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { getModelInfo } from "@/lib/ai/registry";
import { plainText, toSegments } from "@/lib/artifact/parser";
import { cn } from "@/lib/utils";
import type { ChatMessage } from "@/lib/workspace/use-generate";
import { useWorkbench } from "@/stores/workbench";

function Markdown({ text }: { text: string }) {
  return (
    <div className="prose-chat text-[14px] leading-relaxed text-foreground/90">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
    </div>
  );
}

/** What to suggest next for each kind of failure (by `<forge-error code>`). */
const ERROR_HELP: Partial<Record<string, { hint?: string; link?: { label: string; href: string } }>> = {
  missing_key: { link: { label: "Add an API key", href: "/settings?tab=keys" } },
  invalid_key: { link: { label: "Update the key", href: "/settings?tab=keys" } },
  quota: { hint: "Or pick a model from another provider below.", link: { label: "Manage keys", href: "/settings?tab=keys" } },
  rate_limited: { hint: "Wait a few seconds, then retry — or switch model in the composer." },
  overloaded: { hint: "This is on the provider's side. Retry shortly, or switch model in the composer." },
  context_length: { hint: "Switch to a model with a larger context window, or start a narrower request." },
  model_not_found: { hint: "Pick another model from the menu in the composer." },
  unauthenticated: { link: { label: "Sign in again", href: "/login" } },
  migration: { hint: "Apply the newest SQL files in supabase/migrations, then retry." },
};

function ErrorCallout({ message, code }: { message: string; code?: string }) {
  const pathname = usePathname();
  const help = code ? ERROR_HELP[code] : undefined;
  const signIn = help?.link?.href === "/login";
  return (
    <div role="alert" className="flex gap-2.5 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm">
      <AlertTriangleIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
      <div className="min-w-0 space-y-1">
        <p className="wrap-break-word text-destructive">{message}</p>
        {help?.hint && <p className="text-[12.5px] text-muted-foreground">{help.hint}</p>}
        {help?.link && (
          <a
            href={signIn ? `/login?next=${encodeURIComponent(pathname ?? "/dashboard")}` : help.link.href}
            target={signIn ? undefined : "_blank"}
            rel="noopener"
            className="inline-flex items-center gap-1 text-[12.5px] font-medium text-foreground underline-offset-4 hover:underline"
          >
            {help.link.label} <ArrowRightIcon className="size-3" />
          </a>
        )}
      </div>
    </div>
  );
}

function when(iso?: string) {
  if (!iso) return "now";
  try {
    return formatDistanceToNowStrict(new Date(iso), { addSuffix: false });
  } catch {
    return "";
  }
}

function tokens(n?: number) {
  if (!n) return "0";
  return n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : String(n);
}

/** A node on the left timeline rail. */
function Node({ tone }: { tone: "user" | "ai" | "busy" | "error" | "plan" }) {
  return (
    <span
      className={cn(
        "absolute -left-[21px] top-1 grid size-3 place-items-center rounded-full border-2 border-background",
        tone === "user" && "bg-foreground/70",
        tone === "ai" && "bg-brand",
        tone === "plan" && "bg-sky-500",
        tone === "busy" && "animate-pulse-ring bg-signal",
        tone === "error" && "bg-destructive",
      )}
    />
  );
}

function ActionButton({
  icon: Icon,
  label,
  onClick,
  tone = "ghost",
  disabled,
  tip,
}: {
  icon: typeof CopyIcon;
  label?: string;
  onClick: () => void;
  tone?: "ghost" | "brand" | "amber" | "sky";
  disabled?: boolean;
  tip?: string;
}) {
  const btn = (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={tip ?? label}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium transition disabled:pointer-events-none disabled:opacity-40",
        tone === "ghost" && "text-muted-foreground hover:bg-muted hover:text-foreground",
        tone === "brand" && "bg-brand text-brand-foreground hover:bg-brand/90",
        tone === "amber" && "bg-amber-500 text-white hover:bg-amber-500/90",
        tone === "sky" && "bg-sky-500 text-white hover:bg-sky-500/90",
        !label && "w-7 justify-center px-0",
      )}
    >
      <Icon className="size-3.5" />
      {label}
    </button>
  );
  if (!tip) return btn;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{btn}</TooltipTrigger>
      <TooltipContent>{tip}</TooltipContent>
    </Tooltip>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <ActionButton
      icon={copied ? CheckIcon : CopyIcon}
      tip="Copy reply"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1200);
      }}
    />
  );
}

function UserMessage({ message, imageUrls }: { message: ChatMessage; imageUrls: Record<string, string> }) {
  const [expanded, setExpanded] = useState(false);
  const long = message.content.length > 420 || message.content.split("\n").length > 8;
  return (
    <div className="relative">
      <Node tone="user" />
      <div className="label-mono mb-1.5 flex items-center gap-2">
        You <span className="normal-case tracking-normal text-muted-foreground/60">· {when(message.created_at)}</span>
        {message.kind === "plan" && <KindBadge kind="plan" />}
        {message.kind === "fix" && <KindBadge kind="fix" />}
      </div>
      {message.attachments.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {message.attachments.map((a) => {
            const src = a.url ?? imageUrls[a.path];
            return src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={a.path} src={src} alt={a.name} className="size-20 rounded-lg border object-cover" />
            ) : (
              <div key={a.path} className="size-20 rounded-lg border bg-muted" />
            );
          })}
        </div>
      )}
      <div
        className={cn(
          "relative whitespace-pre-wrap break-words rounded-xl border bg-card px-3.5 py-2.5 text-[14px] leading-relaxed",
          message.kind === "fix" && "border-amber-500/30 font-mono text-[12px]",
          long && !expanded && "max-h-40 overflow-hidden",
        )}
      >
        {message.content}
        {long && !expanded && <div className="absolute inset-x-0 bottom-0 h-12 rounded-b-xl bg-gradient-to-t from-card to-transparent" />}
      </div>
      {long && (
        <button onClick={() => setExpanded((e) => !e)} className="mt-1 text-[12px] text-muted-foreground hover:text-foreground">
          {expanded ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
}

function KindBadge({ kind }: { kind: "plan" | "fix" }) {
  return kind === "plan" ? (
    <span className="flex items-center gap-1 rounded-full bg-sky-500/10 px-1.5 py-0.5 text-sky-600 dark:text-sky-400">
      <LightbulbIcon className="size-2.5" /> plan
    </span>
  ) : (
    <span className="flex items-center gap-1 rounded-full bg-amber-500/10 px-1.5 py-0.5 text-amber-600 dark:text-amber-400">
      <WrenchIcon className="size-2.5" /> fix
    </span>
  );
}

export const MessageItem = memo(function MessageItem({
  message,
  imageUrls,
}: {
  message: ChatMessage;
  imageUrls: Record<string, string>;
}) {
  const segments = useMemo(
    () => (message.role === "assistant" ? toSegments(message.content, message.streaming) : []),
    [message.content, message.role, message.streaming],
  );
  const select = useWorkbench((s) => s.select);
  const setWb = useWorkbench((s) => s.set);
  const actions = useChatActions();

  if (message.role === "user") return <UserMessage message={message} imageUrls={imageUrls} />;

  const model = message.model ? getModelInfo(message.model)?.label ?? message.model.split(":").pop() : null;
  const failed = message.status === "error" || segments.some((s) => s.type === "error");
  const plan = message.kind === "plan";
  const isLast = actions?.lastAssistantId === message.id;
  const snapshot = actions?.snapshotByMessage[message.id];
  const isCurrent = snapshot && actions?.currentSnapshotId === snapshot.id;
  const truncated = message.usage?.finishReason === "length";
  const done = !message.streaming;
  const busy = actions?.busy ?? false;

  return (
    <div className="group/msg relative">
      <Node tone={message.streaming ? "busy" : failed ? "error" : plan ? "plan" : "ai"} />
      <div className="label-mono mb-1.5 flex items-center gap-2">
        <span className={plan ? "text-sky-500" : "text-brand"}>✦</span> {model ?? "Assistant"}
        {plan && <KindBadge kind="plan" />}
        {message.status === "aborted" && <span className="text-amber-500">· stopped</span>}
        {done && message.usage?.outputTokens ? (
          <span className="ml-auto normal-case tracking-normal text-muted-foreground/60" title="Input → output tokens">
            {tokens(message.usage.inputTokens)} → {tokens(message.usage.outputTokens)} tok
          </span>
        ) : null}
      </div>
      <div className="space-y-3">
        {segments.length === 0 && message.streaming && (
          <div className="shimmer-text text-sm">{plan ? "Thinking it through…" : "Reading the brief…"}</div>
        )}
        {segments.map((seg, i) => {
          if (seg.type === "text") return <Markdown key={i} text={seg.text} />;
          if (seg.type === "error") return <ErrorCallout key={i} message={seg.message} code={seg.code} />;
          if (seg.type === "suggestions") {
            if (!isLast || !done || busy) return null;
            return (
              <div key={i} className="animate-rise space-y-1.5 pt-1">
                <div className="label-mono flex items-center gap-1.5">
                  <SparklesIcon className="size-3 text-brand" /> Next
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {seg.items.map((item) => (
                    <button
                      key={item}
                      onClick={() => (plan && /^build (this|the) plan/i.test(item) ? actions?.buildPlan() : actions?.fillPrompt(item))}
                      className="group/chip flex items-center gap-1.5 rounded-full border bg-card px-3 py-1.5 text-left text-[12.5px] transition hover:border-brand/50 hover:bg-brand/5"
                    >
                      {item}
                      <ArrowRightIcon className="size-3 text-muted-foreground transition group-hover/chip:translate-x-0.5 group-hover/chip:text-brand" />
                    </button>
                  ))}
                </div>
              </div>
            );
          }
          const filesDone = seg.files.filter((f) => f.done || !message.streaming).length;
          const total = seg.files.length;
          const live = seg.open && message.streaming;
          return (
            <div key={i} className="overflow-hidden rounded-xl border bg-card">
              <div className="flex items-center gap-2 px-3 pb-2 pt-2.5">
                <span className="label-mono">Build log</span>
                <span className="truncate text-[13px] font-medium">{seg.title || "Changes"}</span>
                <span className="ml-auto font-mono text-[10px] text-muted-foreground">
                  {filesDone}/{total}
                </span>
              </div>
              <div className="mx-3 h-[3px] overflow-hidden rounded-full bg-muted">
                <div
                  className={cn("h-full rounded-full transition-all duration-500", live ? "bg-brand" : "bg-signal")}
                  style={{ width: total ? `${(filesDone / total) * 100}%` : live ? "15%" : "100%" }}
                />
              </div>
              <ul className="max-h-60 overflow-auto px-1.5 py-1.5">
                {seg.files.map((f, j) => {
                  const writing = !f.done && message.streaming;
                  return (
                    <li key={`${f.path}-${j}`}>
                      <button
                        onClick={() => {
                          select(f.path);
                          setWb({ view: "code" });
                        }}
                        className={cn(
                          "flex w-full items-center gap-2 rounded-md px-2 py-1 text-left font-mono text-[11.5px] text-muted-foreground transition hover:bg-muted hover:text-foreground",
                          writing && "bg-brand/8 text-foreground",
                        )}
                      >
                        {writing ? (
                          <Loader2Icon className="size-3 shrink-0 animate-spin text-brand" />
                        ) : (
                          <CheckIcon className="size-3 shrink-0 text-signal" />
                        )}
                        <span className="truncate">{f.path}</span>
                        {writing && <span className="ml-auto text-[10px] text-brand">writing</span>}
                      </button>
                    </li>
                  );
                })}
                {seg.deleted.map((p) => (
                  <li key={`del-${p}`} className="flex items-center gap-2 px-2 py-1 font-mono text-[11.5px] text-muted-foreground/70 line-through">
                    <MinusIcon className="size-3 shrink-0 text-destructive" /> {p}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}

        {done && truncated && isLast && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[13px]">
            <AlertTriangleIcon className="size-4 shrink-0 text-amber-500" />
            <span className="flex-1">The reply hit the model&apos;s output limit. Unfinished files were not applied.</span>
          </div>
        )}

        {done && actions && (
          <div className={cn("flex flex-wrap items-center gap-1", !isLast && "opacity-0 transition group-hover/msg:opacity-100 focus-within:opacity-100")}>
            {plan && !failed && isLast && (
              <ActionButton icon={HammerIcon} label="Build this plan" tone="sky" onClick={actions.buildPlan} disabled={busy} />
            )}
            {truncated && isLast && <ActionButton icon={FastForwardIcon} label="Continue" tone="amber" onClick={actions.continueReply} disabled={busy} />}
            {(failed || message.status === "aborted") && isLast && (
              <ActionButton icon={RotateCwIcon} label="Retry" tone="brand" onClick={() => actions.retry(message.id)} disabled={busy} />
            )}
            {snapshot && (
              <>
                <span className={cn("mr-1 font-mono text-[11px]", isCurrent ? "text-brand" : "text-muted-foreground")}>
                  v{actions.versionOf[snapshot.id] ?? "?"}
                  {isCurrent && " · current"}
                </span>
                <ActionButton icon={GitCompareIcon} label="Changes" onClick={() => actions.showDiff(snapshot.id)} />
                {!isCurrent && (
                  <ActionButton icon={RotateCcwIcon} label="Restore" tip="Restore the project to this version" onClick={() => actions.restore(snapshot)} disabled={busy} />
                )}
              </>
            )}
            <CopyButton text={plainText(message.content)} />
          </div>
        )}
      </div>
    </div>
  );
});
