"use client";

import {
  AlertTriangleIcon,
  CheckIcon,
  ExternalLinkIcon,
  FileCode2Icon,
  LockIcon,
  MonitorIcon,
  MousePointerClickIcon,
  RotateCwIcon,
  SmartphoneIcon,
  SparklesIcon,
  TabletIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { VisualEditPanel } from "@/components/workspace/visual-edit-panel";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TEMPLATE_FILES } from "@/lib/template/files";
import { cn } from "@/lib/utils";
import { isPreviewSource, postToPreview, registerPreviewFrame } from "@/lib/workspace/preview-bus";
import { runtime } from "@/lib/webcontainer/runtime";
import { useWorkbench, type Device, type LogLevel, type SelectedElement } from "@/stores/workbench";

const WIDTHS: Record<Device, string> = { desktop: "100%", tablet: "820px", mobile: "390px" };
const DEVICES: { id: Device; icon: typeof MonitorIcon; label: string }[] = [
  { id: "desktop", icon: MonitorIcon, label: "Desktop" },
  { id: "tablet", icon: TabletIcon, label: "Tablet" },
  { id: "mobile", icon: SmartphoneIcon, label: "Mobile" },
];

const STEPS = [
  { key: "booting", label: "Boot runtime" },
  { key: "installing", label: "Install packages" },
  { key: "starting", label: "Start dev server" },
];

export function toggleVisualEdit(force?: boolean) {
  const s = useWorkbench.getState();
  if (!s.previewUrl || s.generating) return;
  const next = force ?? !s.visualEdit;
  s.set({ visualEdit: next, selected: null, view: "preview" });
  postToPreview({ type: "vb:mode", enabled: next });
}

/** Browser-style chrome above the preview. */
export function PreviewToolbar({ readOnly }: { readOnly?: boolean }) {
  const device = useWorkbench((s) => s.device);
  const previewPath = useWorkbench((s) => s.previewPath);
  const previewUrl = useWorkbench((s) => s.previewUrl);
  const visualEdit = useWorkbench((s) => s.visualEdit);
  const generating = useWorkbench((s) => s.generating);
  const status = useWorkbench((s) => s.status);
  const set = useWorkbench((s) => s.set);
  const [path, setPath] = useState(previewPath);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setPath(previewPath), [previewPath]);

  return (
    <div className="flex h-11 shrink-0 items-center gap-2 border-b bg-surface px-3">
      <div className="hidden items-center gap-1.5 pr-1 sm:flex">
        <span className="size-2.5 rounded-full bg-[#ff5f57]/80" />
        <span className="size-2.5 rounded-full bg-[#febc2e]/80" />
        <span className="size-2.5 rounded-full bg-[#28c840]/80" />
      </div>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon-xs" onClick={() => {
              // The iframe can only be refreshed once a dev server exists; otherwise recover the runtime itself.
              if (status === "unsupported") window.location.reload();
              else if (status === "error") void runtime.restartDev(useWorkbench.getState().files);
              else set({ previewKey: Date.now() });
            }}
            aria-label="Reload preview" className="text-muted-foreground">
            <RotateCwIcon />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Reload</TooltipContent>
      </Tooltip>
      <form
        className="flex min-w-0 flex-1 items-center gap-2 rounded-full border bg-background px-3 py-1 focus-within:border-brand/50"
        onSubmit={(e) => {
          e.preventDefault();
          const p = path.startsWith("/") ? path : `/${path}`;
          postToPreview({ type: "vb:navigate", path: p });
          set({ previewPath: p });
        }}
      >
        {status === "ready" ? <LockIcon className="size-3 shrink-0 text-signal" /> : <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-brand" />}
        <span className="hidden shrink-0 font-mono text-[11px] text-muted-foreground lg:inline">localhost:5173</span>
        <input
          value={path}
          onChange={(e) => setPath(e.target.value)}
          className="min-w-0 flex-1 bg-transparent font-mono text-[11px] outline-none"
          aria-label="Preview path"
        />
      </form>
      <div className="flex items-center rounded-full border bg-background p-0.5">
        {DEVICES.map((d) => (
          <Tooltip key={d.id}>
            <TooltipTrigger asChild>
              <button
                onClick={() => set({ device: d.id })}
                aria-label={d.label}
                className={cn("rounded-full p-1 text-muted-foreground transition", device === d.id && "bg-muted text-foreground")}
              >
                <d.icon className="size-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent>{d.label}</TooltipContent>
          </Tooltip>
        ))}
      </div>
      {!readOnly && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              size="xs"
              variant="outline"
              disabled={!previewUrl || generating}
              onClick={() => toggleVisualEdit()}
              className={cn("h-7 rounded-full px-2.5", visualEdit && "border-brand bg-brand text-brand-foreground hover:bg-brand/90 hover:text-brand-foreground")}
            >
              <MousePointerClickIcon /> Edit
            </Button>
          </TooltipTrigger>
          <TooltipContent>Visual edit — click elements to change them</TooltipContent>
        </Tooltip>
      )}
      {previewUrl && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon-xs" asChild className="text-muted-foreground">
              <a href={previewUrl + previewPath} target="_blank" rel="noreferrer" aria-label="Open in new tab">
                <ExternalLinkIcon />
              </a>
            </Button>
          </TooltipTrigger>
          <TooltipContent>Open in new tab</TooltipContent>
        </Tooltip>
      )}
    </div>
  );
}

/** Latest meaningful line from the dev environment, for the boot screen. */
function useLogTail() {
  const [line, setLine] = useState("");
  useEffect(() => {
    const off = runtime.output.on((d) => {
      const clean = d.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "").split(/\r?\n|\r/).map((l) => l.trim()).filter(Boolean).pop();
      if (clean && clean.length > 2) setLine(clean.slice(0, 90));
    });
    return () => {
      off();
    };
  }, []);
  return line;
}

function BootScreen({ readOnly }: { readOnly?: boolean }) {
  const status = useWorkbench((s) => s.status);
  const statusMessage = useWorkbench((s) => s.statusMessage);
  const tail = useLogTail();

  if (status === "error" || status === "unsupported") {
    return (
      <div className="max-w-sm space-y-3 px-6 text-center">
        <AlertTriangleIcon className="mx-auto size-8 text-amber-500" />
        <p className="font-display text-3xl">{status === "unsupported" ? "Preview can't run here" : "The preview stalled"}</p>
        <p className="text-sm text-muted-foreground">
          {status === "unsupported"
            ? "This browser doesn't support in-browser dev servers. Use a recent Chrome, Edge, Brave or Firefox."
            : statusMessage}
        </p>
        {status === "error" && !readOnly && (
          <Button size="sm" variant="outline" className="rounded-full" onClick={() => runtime.restartDev(useWorkbench.getState().files)}>
            <RotateCwIcon /> Try again
          </Button>
        )}
        {status === "unsupported" && (
          <Button size="sm" variant="outline" className="rounded-full" onClick={() => window.location.reload()}>
            <RotateCwIcon /> Reload page
          </Button>
        )}
      </div>
    );
  }

  const idx = STEPS.findIndex((s) => s.key === status);
  return (
    <div className="w-[min(380px,90%)] rounded-2xl border bg-card p-5 shadow-xl">
      <div className="label-mono mb-4 flex items-center justify-between">
        Warming up <span className="text-brand">{Math.max(0, idx) + 1}/3</span>
      </div>
      <ol className="space-y-3">
        {STEPS.map((step, i) => {
          const done = idx > i;
          const active = idx === i || (idx === -1 && i === 0);
          return (
            <li key={step.key} className={cn("flex items-center gap-3 text-sm", !done && !active && "text-muted-foreground/50")}>
              <span
                className={cn(
                  "grid size-5 place-items-center rounded-full border font-mono text-[10px]",
                  done && "border-signal bg-signal text-background",
                  active && "border-brand text-brand",
                )}
              >
                {done ? <CheckIcon className="size-3" /> : i + 1}
              </span>
              <span className={cn(active && "shimmer-text")}>{step.label}</span>
            </li>
          );
        })}
      </ol>
      <div className="mt-5 truncate rounded-lg bg-muted px-3 py-2 font-mono text-[11px] text-muted-foreground">
        <span className="text-brand">›</span> {tail || "starting…"}
      </div>
    </div>
  );
}

const RUNTIME_LABEL: Partial<Record<string, string>> = {
  idle: "Preparing the dev environment",
  booting: "Booting the dev environment",
  installing: "Installing packages",
  starting: "Starting the dev server",
  ready: "Dev server ready",
};

/**
 * Shown over the preview during a project's first build, instead of the
 * starter placeholder: what's being written, and that the preview will load
 * by itself when the code is done.
 */
function GeneratingScreen() {
  const generating = useWorkbench((s) => s.generating);
  const streamingPath = useWorkbench((s) => s.streamingPath);
  const status = useWorkbench((s) => s.status);
  // Joined into a string so the selector result is stable between renders.
  const written = useWorkbench((s) =>
    Object.keys(s.files)
      .filter((p) => p !== s.streamingPath && s.files[p] !== TEMPLATE_FILES[p])
      .join("\n"),
  );
  const files = written ? written.split("\n") : [];
  const recent = files.slice(-4).reverse();

  return (
    <div className="w-[min(420px,90%)] rounded-2xl border bg-card p-5 shadow-xl" role="status" aria-live="polite">
      <div className="flex items-center gap-3">
        <span className="relative grid size-10 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
          <SparklesIcon className="size-5" />
          <span className="absolute inset-0 animate-ping rounded-xl bg-brand/10 [animation-duration:2s]" />
        </span>
        <div className="min-w-0">
          <p className="font-medium">{generating ? "Generating your app…" : "Loading your app…"}</p>
          <p className="text-[13px] text-muted-foreground">
            {generating ? "The preview opens by itself when the code is ready." : "Almost there — refreshing the preview."}
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-1.5 rounded-xl border bg-background/60 p-2.5 font-mono text-[11.5px]">
        {streamingPath ? (
          <div className="flex items-center gap-2 text-foreground">
            <FileCode2Icon className="size-3.5 shrink-0 text-brand" />
            <span className="shimmer-text truncate">{streamingPath}</span>
            <span className="ml-auto shrink-0 text-[10px] text-brand">writing</span>
          </div>
        ) : generating ? (
          <div className="shimmer-text px-0.5 text-muted-foreground">{files.length ? "Planning the next file…" : "Reading the brief…"}</div>
        ) : null}
        {recent.map((p) => (
          <div key={p} className="flex items-center gap-2 text-muted-foreground">
            <CheckIcon className="size-3.5 shrink-0 text-signal" />
            <span className="truncate">{p}</span>
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between text-[11.5px] text-muted-foreground">
        <span>
          {files.length} file{files.length === 1 ? "" : "s"} written
        </span>
        <span className="flex items-center gap-1.5">
          <span className={cn("size-1.5 rounded-full", status === "ready" ? "bg-signal" : "animate-pulse bg-brand")} />
          {RUNTIME_LABEL[status] ?? "Dev environment"}
        </span>
      </div>
    </div>
  );
}

export function PreviewPanel({ readOnly }: { readOnly?: boolean }) {
  const status = useWorkbench((s) => s.status);
  const previewUrl = useWorkbench((s) => s.previewUrl);
  const previewKey = useWorkbench((s) => s.previewKey);
  const device = useWorkbench((s) => s.device);
  const visualEdit = useWorkbench((s) => s.visualEdit);
  const selected = useWorkbench((s) => s.selected);
  const set = useWorkbench((s) => s.set);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const freshBuild = useWorkbench((s) => s.freshBuild);
  // Each (re)load of the iframe opens the page the person was last on.
  const [frame, setFrame] = useState(() => ({ key: previewKey, path: useWorkbench.getState().previewPath }));
  if (frame.key !== previewKey) setFrame({ key: previewKey, path: useWorkbench.getState().previewPath });
  useEffect(() => {
    registerPreviewFrame(frameRef.current);
    return () => registerPreviewFrame(null);
  });

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (!isPreviewSource(e.source)) return;
      const d = e.data as { source?: string; type?: string } & Record<string, unknown>;
      if (d?.source !== "vb-bridge") return;
      const s = useWorkbench.getState();
      switch (d.type) {
        case "vb:ready":
          s.pushLog("system", `Page loaded · ${s.previewPath}`);
          if (s.visualEdit) postToPreview({ type: "vb:mode", enabled: true });
          if (s.selected) postToPreview({ type: "vb:select-loc", loc: s.selected.loc });
          break;
        case "vb:select":
          set({ selected: d as unknown as SelectedElement });
          break;
        case "vb:location":
          set({ previewPath: String(d.path) });
          break;
        case "vb:console":
          if (typeof d.text === "string") s.pushLog((d.level as LogLevel) ?? "log", d.text);
          break;
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [set]);

  const loading = status !== "ready" || !previewUrl;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PreviewToolbar readOnly={readOnly} />
      <div className="relative flex min-h-0 flex-1">
        <div
          className={cn(
            "relative flex min-w-0 flex-1 items-stretch justify-center overflow-auto",
            device !== "desktop" ? "bg-dots bg-surface" : "bg-background",
            visualEdit && "ring-2 ring-inset ring-brand/40",
          )}
        >
          {previewUrl && (
            <iframe
              key={previewKey}
              ref={frameRef}
              src={previewUrl + frame.path}
              title="App preview"
              className={cn(
                "h-full bg-white transition-[width] duration-500 ease-out",
                device !== "desktop" && "my-6 h-[calc(100%-3rem)] rounded-[22px] border-[6px] border-foreground/85 shadow-2xl",
              )}
              style={{ width: WIDTHS[device] }}
              allow="clipboard-read; clipboard-write; geolocation; microphone; camera; fullscreen"
            />
          )}
          {freshBuild && status !== "error" && status !== "unsupported" ? (
            <div className="bg-dots absolute inset-0 grid place-items-center bg-surface">
              <GeneratingScreen />
            </div>
          ) : (
            loading && (
              <div className="bg-dots absolute inset-0 grid place-items-center bg-surface">
                <BootScreen readOnly={readOnly} />
              </div>
            )
          )}
          {visualEdit && !selected && !loading && (
            <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-foreground px-4 py-2 text-xs text-background shadow-lg">
              <MousePointerClickIcon className="mr-1.5 inline size-3.5 text-brand" />
              Click any element to edit it · <kbd className="font-mono">Esc</kbd> to exit
            </div>
          )}
        </div>
        {visualEdit && !readOnly && selected && (
          <div className="animate-rise w-72 shrink-0 border-l bg-card">
            <VisualEditPanel selected={selected} />
          </div>
        )}
      </div>
    </div>
  );
}
