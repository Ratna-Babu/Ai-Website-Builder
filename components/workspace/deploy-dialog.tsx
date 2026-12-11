"use client";

import { formatDistanceToNow } from "date-fns";
import { ArrowUpRightIcon, CheckIcon, CopyIcon, DownloadIcon, Loader2Icon, RocketIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { NetlifyConnect, useNetlify } from "@/components/deploy/netlify-connect";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn, getErrorMessage } from "@/lib/utils";
import { runtime } from "@/lib/webcontainer/runtime";
import { useWorkbench } from "@/stores/workbench";

type Phase = "idle" | "building" | "uploading" | "done" | "error";

const STEPS: { phase: Phase; label: string; hint: string }[] = [
  {
    phase: "building",
    label: "Build",
    hint: "vite build, right here in your browser",
  },
  {
    phase: "uploading",
    label: "Upload",
    hint: "zip → Netlify, processed on their CDN",
  },
  { phase: "done", label: "Live", hint: "a real URL anyone can open" },
];

function toBase64(bytes: Uint8Array) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

type Props = {
  projectId: string;
  title: string;
  deployUrl: string | null;
  deployedAt: string | null;
  onDeployed: (v: { deploy_url: string; deployed_at: string }) => void;
  onDownload: () => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function DeployButton({ deployUrl, onClick }: { deployUrl: string | null; onClick: () => void }) {
  const generating = useWorkbench((s) => s.generating);
  return (
    <Button size="sm" variant="outline" onClick={onClick} disabled={generating} className="rounded-full">
      <span className="relative">
        <RocketIcon />
        {deployUrl && <span className="absolute -right-0.5 -top-0.5 size-1.5 rounded-full bg-signal" />}
      </span>
      <span className="hidden md:inline">Publish</span>
    </Button>
  );
}

export function DeployDialog(props: Props) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={props.open} onOpenChange={(o) => !busy && props.onOpenChange(o)}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-md">
        {props.open && <DeployPanel {...props} onBusyChange={setBusy} />}
      </DialogContent>
    </Dialog>
  );
}

function DeployPanel({
  projectId,
  title,
  deployUrl,
  deployedAt,
  onDeployed,
  onDownload,
  onBusyChange,
}: Props & { onBusyChange: (busy: boolean) => void }) {
  const { status, setStatus } = useNetlify();
  const [phase, setPhaseState] = useState<Phase>("idle");
  const [failedAt, setFailedAt] = useState<Phase | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const previewReady = useWorkbench((s) => s.status === "ready");
  const generating = useWorkbench((s) => s.generating);
  const busy = phase === "building" || phase === "uploading";

  function setPhase(p: Phase) {
    setPhaseState(p);
    onBusyChange(p === "building" || p === "uploading");
  }

  async function deploy() {
    setError(null);
    setFailedAt(null);
    let current: Phase = "building";
    try {
      setPhase("building");
      const built = await runtime.buildProject();
      const files = Object.fromEntries(Object.entries(built).map(([p, bytes]) => [p, toBase64(bytes)]));
      current = "uploading";
      setPhase("uploading");
      const res = await fetch("/api/deploy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, files }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401 || res.status === 402) setStatus({ connected: false });
        throw new Error(data.error ?? `Deploy failed (${res.status})`);
      }
      onDeployed({ deploy_url: data.url, deployed_at: data.deployedAt });
      setPhase("done");
      toast.success("Your site is live", {
        action: {
          label: "Open",
          onClick: () => window.open(data.url, "_blank"),
        },
      });
    } catch (err) {
      setError(getErrorMessage(err));
      setFailedAt(current);
      setPhase("error");
    }
  }

  async function copy() {
    if (!deployUrl) return;
    await navigator.clipboard.writeText(deployUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const activeIndex = STEPS.findIndex((s) => s.phase === phase);

  return (
    <>
      <DialogHeader className="p-5 pb-4">
        <div className="label-mono flex items-center gap-1.5">
          <RocketIcon className="size-3" /> Publish
        </div>
        <DialogTitle className="font-display text-3xl font-normal">
          Ship it to the <em className="text-ember">world</em>.
        </DialogTitle>
        <DialogDescription>
          Builds a production bundle of “{title}” and publishes it to your Netlify account. Re-publishing updates the same URL.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4 px-5 pb-5">
        {deployUrl && (
          <div className="flex items-center gap-2 rounded-full border bg-surface py-1 pl-3 pr-1">
            <span className="relative flex size-2">
              <span className="absolute inset-0 animate-ping rounded-full bg-signal opacity-60" />
              <span className="relative size-2 rounded-full bg-signal" />
            </span>
            <a href={deployUrl} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate font-mono text-xs hover:underline">
              {deployUrl.replace(/^https?:\/\//, "")}
            </a>
            <Button size="icon-xs" variant="ghost" className="rounded-full" onClick={copy} aria-label="Copy URL">
              {copied ? <CheckIcon /> : <CopyIcon />}
            </Button>
            <Button size="icon-xs" variant="ghost" className="rounded-full" asChild>
              <a href={deployUrl} target="_blank" rel="noreferrer" aria-label="Open site">
                <ArrowUpRightIcon />
              </a>
            </Button>
          </div>
        )}
        {deployedAt && phase === "idle" && (
          <p className="-mt-2 pl-3 font-mono text-[10.5px] text-muted-foreground">
            last published {formatDistanceToNow(new Date(deployedAt), { addSuffix: true })}
          </p>
        )}

        {status && !status.connected ? (
          <NetlifyConnect status={status} onChange={setStatus} />
        ) : (
          <>
            <ol className="space-y-2.5 rounded-2xl border bg-surface p-4">
              {STEPS.map((s, i) => {
                const failedIndex = STEPS.findIndex((x) => x.phase === failedAt);
                const failed = failedAt === s.phase;
                const done = phase === "done" || (busy && activeIndex > i) || failedIndex > i;
                const active = activeIndex === i && busy;
                return (
                  <li
                    key={s.phase}
                    className={cn("flex items-center gap-3 text-sm", !done && !active && !failed && "text-muted-foreground")}
                  >
                    <span
                      className={cn(
                        "grid size-6 shrink-0 place-items-center rounded-full border font-mono text-[10px]",
                        done && "border-signal bg-signal text-background",
                        active && "border-brand text-brand",
                        failed && "border-destructive bg-destructive text-white",
                      )}
                    >
                      {done ? (
                        <CheckIcon className="size-3" />
                      ) : active ? (
                        <Loader2Icon className="size-3 animate-spin" />
                      ) : failed ? (
                        <XIcon className="size-3" />
                      ) : (
                        i + 1
                      )}
                    </span>
                    <span className={cn("font-medium", active && "shimmer-text")}>{s.label}</span>
                    <span className="ml-auto truncate text-[11px] text-muted-foreground">{s.hint}</span>
                  </li>
                );
              })}
            </ol>
            {error && <p className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
            <Button
              className="h-10 w-full rounded-full bg-brand text-brand-foreground hover:bg-brand/90"
              onClick={deploy}
              disabled={busy || !previewReady || generating || !status}
            >
              {busy ? <Loader2Icon className="animate-spin" /> : <RocketIcon />}
              {busy ? (phase === "building" ? "Building…" : "Publishing…") : deployUrl ? "Publish update" : "Publish"}
            </Button>
            {!previewReady && (
              <p className="text-center text-xs text-muted-foreground">Waiting for the dev environment to finish starting…</p>
            )}
          </>
        )}
      </div>

      <div className="flex items-center justify-between border-t bg-surface px-5 py-3">
        <span className="text-xs text-muted-foreground">Prefer your own hosting?</span>
        <Button size="sm" variant="ghost" className="rounded-full" onClick={onDownload}>
          <DownloadIcon /> Download source
        </Button>
      </div>
    </>
  );
}
